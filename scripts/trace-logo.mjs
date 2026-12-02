// Traces the client's logo (from her own artwork) into a vector SVG, keeping her exact shapes.
// Usage: node scripts/trace-logo.mjs   ->  src/assets/logo/blooming-logo.svg (round logo)
//                                          src/assets/logo/blooming-wordmark.svg (header crop)
import potrace from 'potrace';
import { writeFileSync } from 'node:fs';

const SRC = 'design/media-source/logo/logo-trace-src.png'; // 2580x1920, black logo on white (3x the crop 150,300 860x640)
const opts = { threshold: 150, turdSize: 6, optTolerance: 0.25, alphaMax: 1.0, color: 'currentColor', background: 'transparent' };

potrace.trace(SRC, opts, (err, svg) => {
  if (err) throw err;
  // make it scalable: keep the viewBox, drop fixed width/height
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  const [w, h] = [Number(m[1]), Number(m[2])];
  const clean = svg.replace(/\s(width|height|viewBox)="[^"]*"/g, '');
  const full = clean.replace('<svg ', `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Blooming Events" `);
  writeFileSync('src/assets/logo/blooming-logo.svg', full);
  // header wordmark: the flowing line, "Blooming" and "EVENTS" (inside the circle), same paths cropped by viewBox
  const word = full.replace(`viewBox="0 0 ${w} ${h}"`, `viewBox="${3 * 185} ${3 * 245} ${3 * 490} ${3 * 210}"`);
  writeFileSync('src/assets/logo/blooming-wordmark.svg', word);
  console.log('traced', w, 'x', h, 'paths:', (svg.match(/<path/g) || []).length, 'bytes:', full.length);
});
