// Makes the icons that browsers and phones ask for by name, from public/favicon.svg:
//   public/favicon.ico          (16, 32 and 48 px, PNG inside an ICO wrapper; old browsers and some crawlers)
//   public/apple-touch-icon.png (180 px, square corners: iPhones round them and fill transparency with black)
// Run: node scripts/media/icons.mjs
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';

const svg = await readFile('public/favicon.svg', 'utf8');
const png = (src, size) => sharp(Buffer.from(src), { density: 72 * size / 64 * 4 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

// favicon.ico: header, one directory entry per size, then the PNGs
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(svg, s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(images[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
  offset += images[i].length;
});
await writeFile('public/favicon.ico', Buffer.concat([head, ...images]));

// apple-touch-icon: same flower on a full-bleed charcoal square
await writeFile('public/apple-touch-icon.png', await png(svg.replace('rx="14"', 'rx="0"'), 180));
console.log('favicon.ico and apple-touch-icon.png written');
