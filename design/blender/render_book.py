"""Render one themed logbook's frames (intro + opening) for the website.

Inside Blender:  exec(open(r"<repo>/design/blender/render_book.py").read(), {"THEME": "weddings"})
Writes PNGs to design/blender/renders/book/<theme>/f_###.png (every 2nd frame, 1..END).
Convert to WebP for the site with scripts/media/book-frames.sh.
"""
import bpy, os, time

REPO = r"C:\Users\micha\blooming flower"
theme = globals()["THEME"]
src = open(os.path.join(REPO, "design", "blender", "build_book.py"), encoding="utf-8").read()
ns = {"THEME": theme, "__name__": "__main__"}
exec(src, ns)
sc = bpy.data.scenes["Book"]
sc.render.resolution_x, sc.render.resolution_y = 1200, 825
sc.eevee.taa_render_samples = 40
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
out = os.path.join(REPO, "design", "blender", "renders", "book", theme)
os.makedirs(out, exist_ok=True)
t = time.time()
for f in range(1, ns["END"] + 1, 2):
    sc.frame_set(f)
    sc.render.filepath = os.path.join(out, f"f_{f:03d}.png")
    bpy.ops.render.render(write_still=True)
print(theme, "rendered in", round(time.time() - t), "s")
