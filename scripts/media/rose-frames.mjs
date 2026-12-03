// Turns the Blender frame renders into the web sizes the homepage rose uses.
// Usage: node scripts/media/rose-frames.mjs [render_dir]
//   render_dir defaults to design/blender/renders/frames/rose_hd (1600px PNGs from render_rose_frames.py)
// Output: public/rose/lg (1100px) and public/rose/md (720px) as transparent WebP.
// smartSubsample keeps full colour detail on edges: a red rose loses most crispness without it.
import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const src = process.argv[2] ?? 'design/blender/renders/frames/rose_hd';
const files = (await readdir(src)).filter((f) => f.endsWith('.png')).sort();
for (const [name, size] of [['lg', 1100], ['md', 720]]) {
  const out = join('public/rose', name);
  await mkdir(out, { recursive: true });
  let bytes = 0;
  for (const f of files) {
    const info = await sharp(join(src, f)).resize(size, size, { kernel: 'lanczos3' })
      .webp({ quality: 88, alphaQuality: 90, smartSubsample: true, effort: 6 })
      .toFile(join(out, f.replace(/\.png$/, '.webp')));
    bytes += info.size;
  }
  console.log(`${name}: ${files.length} frames, ${(bytes / 1048576).toFixed(1)} MB`);
}
