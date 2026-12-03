// Turns the Blender frame renders into the web sizes the homepage rose uses.
// Usage: node scripts/media/rose-frames.mjs [render_dir] [sets]
//   render_dir defaults to design/blender/renders/frames/rose_hd (1100px PNGs from render_rose_frames.py)
//   sets: comma list of lg,md,sm (default all)
// Output, as transparent WebP: public/rose/lg (1100px) and md (860px) for the homepage rose,
// sm (400px) for the small footer rose (190px box, up to 2x screens).
// smartSubsample keeps full colour detail on edges: a red rose loses most crispness without it.
import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const src = process.argv[2] ?? 'design/blender/renders/frames/rose_hd';
const files = (await readdir(src)).filter((f) => f.endsWith('.png')).sort();
const only = process.argv[3]?.split(',');
// quality per set: at phone size 78 looks the same as 88 at about two thirds of the weight
const sets = [['lg', 1100, 84], ['md', 860, 78], ['sm', 400, 80]].filter(([n]) => !only || only.includes(n));
for (const [name, size, quality] of sets) {
  const out = join('public/rose', name);
  await mkdir(out, { recursive: true });
  let bytes = 0;
  for (const f of files) {
    const buf = await sharp(join(src, f)).resize(size, size, { kernel: 'lanczos3' })
      .webp({ quality, alphaQuality: 90, smartSubsample: true, effort: 6 })
      .toBuffer();
    // a running dev server can hold a file for a moment on Windows: try again briefly
    for (let t = 0; ; t++) {
      try { await writeFile(join(out, f.replace(/\.png$/, '.webp')), buf); break; }
      catch (e) { if (t >= 8) throw e; await new Promise((r) => setTimeout(r, 250)); }
    }
    bytes += buf.length;
  }
  console.log(`${name}: ${files.length} frames, ${(bytes / 1048576).toFixed(1)} MB`);
}
