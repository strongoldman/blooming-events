"""Render the rose's bloom (bud -> open) and its seamless breathing loop as transparent frames.

Run headless (separate from any open Blender):
  blender.exe -b --python design/blender/render_rose_frames.py -- <out_dir> [size] [step]
Frames: bloom_###.png for 1..BLOOM_END and loop_###.png for BLOOM_END..IDLE_END (last loop frame = first).
"""
import bpy, os, sys

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else os.path.join(os.path.dirname(__file__), "renders", "frames", "rose")
SIZE = int(argv[1]) if len(argv) > 1 else 900
STEP = int(argv[2]) if len(argv) > 2 else 2
os.makedirs(OUT, exist_ok=True)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_flower.py"), encoding="utf-8").read())

sc = bpy.context.scene
try:
    sc.render.engine = "BLENDER_EEVEE_NEXT"
except TypeError:
    sc.render.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = int(argv[3]) if len(argv) > 3 else 48
sc.render.filter_size = 1.0                       # crisper anti-aliasing than the default 1.5
for attr, val in (("shadow_resolution_scale", 1.0), ("use_shadows", True)):
    if hasattr(sc.eevee, attr):
        setattr(sc.eevee, attr, val)
if hasattr(sc.eevee, "use_raytracing"):
    sc.eevee.use_raytracing = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"

def shot(frame, name):
    sc.frame_set(frame)
    sc.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)

for f in range(13, BLOOM_END + 1, STEP):           # the round bud onwards
    shot(f, f"bloom_{f:03d}.png")
shot(BLOOM_END, f"bloom_{BLOOM_END:03d}.png")
for f in range(BLOOM_END, IDLE_END, STEP):
    shot(f, f"loop_{f:03d}.png")
print("FRAMES DONE", OUT)
