"""Render the rose's bloom (bud -> open) and its seamless breathing loop as transparent frames.

Run headless (separate from any open Blender):
  blender.exe -b --python design/blender/render_rose_frames.py -- <out_dir> [size] [step] [samples]
Defaults: 1100px, every 2nd frame, 48 Eevee samples: about 15 minutes for all 73 frames.
Frames: bloom_###.png for 1..BLOOM_END and loop_###.png for BLOOM_END..IDLE_END (last loop frame = first).
"""
import bpy, os, sys

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0]) if argv else os.path.join(os.path.dirname(__file__), "renders", "frames", "rose")
SIZE = int(argv[1]) if len(argv) > 1 else 1100    # the largest size the site shows; bigger only costs time
STEP = int(argv[2]) if len(argv) > 2 else 2
os.makedirs(OUT, exist_ok=True)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_flower.py"), encoding="utf-8").read())

sc = bpy.context.scene
try:
    sc.render.engine = "BLENDER_EEVEE_NEXT"
except TypeError:
    sc.render.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = int(argv[3]) if len(argv) > 3 else 48     # with the shadow settings below this is clean; ~12 s a frame at 1100px
# soft, clean shadows: the darker lighting (little ambient) shows shadow grain at the defaults
for attr, val in (("shadow_ray_count", 4), ("shadow_step_count", 12)):
    if hasattr(sc.eevee, attr):
        setattr(sc.eevee, attr, val)
ro = getattr(sc.eevee, "ray_tracing_options", None)
if ro is not None:
    ro.resolution_scale, ro.use_denoise = "1", True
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
sc.render.image_settings.compression = 15         # quick to save; sharp makes the small WebP files anyway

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
