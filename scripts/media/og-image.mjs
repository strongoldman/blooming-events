// Builds the link-preview pictures (1200 x 630) shown when a page is shared on WhatsApp, Instagram,
// Facebook or X:
//   public/og.jpg              her round logo beside the open rose (every page)
//   public/og/<album>.jpg      her logo beside two stills from that album (the album pages)
// Run: node scripts/media/og-image.mjs   (after changing the logo, the rose renders or the albums)
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';

const W = 1200, H = 630;
const CHARCOAL = '#26272C', PEARL = '#F7F3EE';
const albums = {                               // slug: the two chapter stills to show
  weddings: ['the-bride', 'the-wedding'],
  birthdays: ['made-for-her', 'the-table'],
  tributes: ['arrival', 'reception'],
};

const logoSvg = (await readFile('src/assets/logo/blooming-logo.svg', 'utf8'))
  .replace('<svg ', `<svg fill="${PEARL}" color="${PEARL}" `);
const logoAt = async (width) => {
  const png = await sharp(Buffer.from(logoSvg), { density: 200 }).resize({ width }).png().toBuffer();
  return { png, h: (await sharp(png).metadata()).height };
};
const backdrop = (glowX) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="g" cx="${glowX}" cy="0.5" r="0.42"><stop offset="0" stop-color="#B4233A" stop-opacity=".28"/><stop offset="1" stop-color="#B4233A" stop-opacity="0"/></radialGradient>
    <linearGradient id="line" x1="0" x2="1"><stop offset="0" stop-color="#CDB08A" stop-opacity="0"/><stop offset=".5" stop-color="#CDB08A" stop-opacity=".55"/><stop offset="1" stop-color="#CDB08A" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect x="70" y="${H - 46}" width="${W - 140}" height="1" fill="url(#line)"/>
</svg>`);
const save = async (layers, out) => {
  await sharp({ create: { width: W, height: H, channels: 3, background: CHARCOAL } })
    .composite(layers).jpeg({ quality: 84, mozjpeg: true }).toFile(out);
  console.log(out);
};

// ---- every page: logo + the open rose
{
  const logo = await logoAt(560);
  const rose = await sharp('public/rose/lg/loop_100.webp').resize(600, 600).png().toBuffer();
  await save([
    { input: backdrop(0.73), left: 0, top: 0 },
    { input: rose, left: W - 630, top: Math.round((H - 600) / 2) + 6 },
    { input: logo.png, left: 70, top: Math.round((H - logo.h) / 2) - 4 },
  ], 'public/og.jpg');
}

// ---- album pages: logo + two stills in arched frames (the arch echoes the site's photo frames)
await mkdir('public/og', { recursive: true });
const PH = 520, PW = Math.round(PH * 540 / 960), GAP = 18, R = PW / 2;
const arch = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}"><path d="M0 ${R} A${R} ${R} 0 0 1 ${PW} ${R} V${PH - 14} Q${PW} ${PH} ${PW - 14} ${PH} H14 Q0 ${PH} 0 ${PH - 14} Z" fill="#fff"/></svg>`);
const framed = async (file) => sharp(file).resize(PW, PH, { fit: 'cover' }).composite([{ input: arch, blend: 'dest-in' }]).png().toBuffer();
const logo = await logoAt(440);
for (const [slug, stills] of Object.entries(albums)) {
  const [a, b] = await Promise.all(stills.map((s) => framed(`public/media/${slug}/${s}.jpg`)));
  const right = W - 70, top = Math.round((H - PH) / 2) - 4;
  await save([
    { input: backdrop(0.72), left: 0, top: 0 },
    { input: a, left: right - PW * 2 - GAP, top },
    { input: b, left: right - PW, top },
    { input: logo.png, left: 56, top: Math.round((H - logo.h) / 2) - 4 },
  ], `public/og/${slug}.jpg`);
}
