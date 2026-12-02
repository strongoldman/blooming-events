// Shared particle drawing for the rose menu and the album theatre: petals, confetti and balloons.
export const DPR = Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);

export type Petal = {
  x: number; y: number; rot: number; flip: number; s: number; pal: number;
  vx?: number; vy?: number; vr?: number; vf?: number; a?: number; [k: string]: any;
};

const PETAL_PALETTES = [
  ['#3E0309', '#8A0C20', '#C8324A'],
  ['#5C0613', '#A3142B', '#D9475E'],
  ['#4A0510', '#9C1428', '#E0607A'],
  ['#6E0A1A', '#B4233A', '#F2B8BF'],
];

/** A single rose petal that tumbles (flip) as it falls. `scale` = canvas pixels per CSS pixel. */
export function drawPetal(ctx: CanvasRenderingContext2D, p: Petal, alpha = 1, scale = DPR) {
  const flipX = Math.cos(p.flip);
  ctx.save();
  ctx.translate(p.x * scale, p.y * scale);
  ctx.rotate(p.rot);
  ctx.scale(scale * (0.25 + 0.75 * Math.abs(flipX)), scale * (0.8 + 0.2 * Math.abs(Math.sin(p.flip * 0.7))));
  ctx.globalAlpha = alpha;
  const s = p.s, pal = PETAL_PALETTES[p.pal % PETAL_PALETTES.length];
  const g = ctx.createRadialGradient(0, s * 0.8, s * 0.1, 0, 0, s * 1.3);
  g.addColorStop(0, pal[0]); g.addColorStop(0.5, pal[1]); g.addColorStop(1, flipX > 0 ? pal[2] : pal[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, s);
  ctx.bezierCurveTo(s * 0.95, s * 0.45, s * 0.8, -s * 0.85, 0, -s * 0.92);
  ctx.bezierCurveTo(-s * 0.8, -s * 0.85, -s * 0.95, s * 0.45, 0, s);
  ctx.fill();
  if (s > 7) {
    ctx.globalAlpha = alpha * 0.28; ctx.strokeStyle = '#2A0207'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(0, s * 0.85); ctx.quadraticCurveTo(s * 0.1, 0, 0, -s * 0.7); ctx.stroke();
  }
  ctx.restore();
}

// Birthday palette from the client's "White Affair": black, white, silver and gold, with a touch of blush.
export const CELEBRATION = ['#E9CF8F', '#D4AF6A', '#C9CDD2', '#F4F1EC', '#1E1E22', '#F2B8BF', '#B9BEC6'];

/** Confetti: small foil ribbons and dots that flutter (flip) as they fall. */
export function drawConfetti(ctx: CanvasRenderingContext2D, p: Petal, alpha = 1, scale = DPR) {
  ctx.save();
  ctx.translate(p.x * scale, p.y * scale);
  ctx.rotate(p.rot);
  const flip = Math.cos(p.flip);
  ctx.scale(scale, scale * Math.max(0.15, Math.abs(flip)));
  ctx.globalAlpha = alpha;
  const c = CELEBRATION[p.pal % CELEBRATION.length];
  ctx.fillStyle = flip > 0 ? c : shade(c, -18);
  if (p.pal % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, p.s * 0.35, 0, 6.283); ctx.fill(); }
  else ctx.fillRect(-p.s * 0.5, -p.s * 0.18, p.s, p.s * 0.36);
  ctx.restore();
}

/** A glossy balloon with a knot and a curling string. */
export function drawBalloon(ctx: CanvasRenderingContext2D, b: Petal, alpha = 1, scale = DPR) {
  const r = b.s;
  const c = CELEBRATION[b.pal % CELEBRATION.length];
  ctx.save();
  ctx.translate(b.x * scale, b.y * scale);
  ctx.rotate(Math.sin(b.flip) * 0.12);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  // string
  ctx.strokeStyle = 'rgba(230, 225, 215, .55)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(0, r * 1.18);
  for (let i = 1; i <= 6; i++) ctx.quadraticCurveTo((i % 2 ? 1 : -1) * r * 0.25, r * 1.18 + i * r * 0.32 - r * 0.16, Math.sin(b.flip + i) * r * 0.1, r * 1.18 + i * r * 0.32);
  ctx.stroke();
  // body
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.25);
  g.addColorStop(0, shade(c, 45)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, r * 1.12);
  ctx.bezierCurveTo(r * 1.05, r * 0.75, r * 1.02, -r * 1.05, 0, -r * 1.05);
  ctx.bezierCurveTo(-r * 1.02, -r * 1.05, -r * 1.05, r * 0.75, 0, r * 1.12);
  ctx.fill();
  // knot
  ctx.fillStyle = shade(c, -30);
  ctx.beginPath(); ctx.moveTo(-r * 0.1, r * 1.2); ctx.lineTo(r * 0.1, r * 1.2); ctx.lineTo(0, r * 1.08); ctx.fill();
  // highlight
  ctx.globalAlpha = alpha * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.45, r * 0.16, r * 0.3, -0.5, 0, 6.283); ctx.fill();
  ctx.restore();
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

export function fitCanvas(cv: HTMLCanvasElement, scale = DPR) {
  cv.width = Math.round(innerWidth * scale);
  cv.height = Math.round(innerHeight * scale);
}

export const ease = {
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2),
  linear: (t: number) => t,
};

/** Animate over `ms`. Steps run at most ~60 times a second, so per-step motion is the same speed on
 *  60, 90 and 120 Hz screens. `abort()` ends it early (used for "tap to skip"). */
export const tween = (ms: number, fn: (k: number, raw: number) => void, ez = ease.outExpo, abort?: () => boolean) =>
  new Promise<void>((res) => {
    const t0 = performance.now();
    let last = -1e9;
    const step = (t: number) => {
      if (abort?.()) return res();
      const k = Math.min(1, (t - t0) / ms);
      if (t - last >= 15 || k >= 1) { last = t; fn(ez(k), k); }
      k < 1 ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });

/** Phones and low-power devices get lighter, shorter effects. */
export const lightMode = () => innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
