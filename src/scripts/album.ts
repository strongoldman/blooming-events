// Album theatre. Two looks:
//  - "petals" (Weddings, Tributes): rose petals storm in, swirl into the album's name, rain away;
//    chapters change with a diagonal wave of petals; petals and gold dust drift in the room.
//  - "celebration" (Birthdays): the rose petals pop into confetti and balloons float up; the name
//    forms from confetti; chapters change with a rising wave of balloons; balloons drift up the room,
//    confetti falls, and the ending fires confetti cannons.
import { drawPetal, drawConfetti, drawBalloon, fitCanvas, tween as baseTween, ease, wait, reducedMotion, lightMode, DPR, type Petal } from './particles';
import type { Collection } from '../data/home';

const ARCH = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 90 150' preserveAspectRatio='none'><filter id='b'><feGaussianBlur stdDeviation='2.4'/></filter><path filter='url(#b)' d='M6 146 L6 52 C6 22 24 5 45 5 C66 5 84 22 84 52 L84 146 Z' fill='black'/></svg>",
)}")`;
const SOFT_RECT = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90' preserveAspectRatio='none'><filter id='b'><feGaussianBlur stdDeviation='2.2'/></filter><rect filter='url(#b)' x='4' y='4' width='152' height='82' rx='10' fill='black'/></svg>",
)}")`;

export function startAlbum(root: HTMLElement) {
  const album: Collection = JSON.parse(root.dataset.album!);
  const party = album.theme === 'celebration';
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as unknown as T;
  const reduce = reducedMotion();
  const light = lightMode();
  // tap anywhere during the opening to skip straight to the album
  let skipping = false;
  const tween = (ms: number, fn: (k: number, raw: number) => void, ez = ease.outExpo) => baseTween(ms, fn, ez, () => skipping);

  const amb = $<HTMLCanvasElement>('[data-ambient]'), actx = amb.getContext('2d')!;
  const storm = $<HTMLCanvasElement>('[data-storm]'), sctx = storm.getContext('2d')!;
  const trail = $<HTMLCanvasElement>('[data-trail]'), tctx = trail.getContext('2d')!;
  const glow = $<HTMLCanvasElement>('[data-glow]'), gctx = glow.getContext('2d')!;
  const film = $<HTMLElement>('[data-film]'), stage = $<HTMLElement>('[data-stage]');
  const video = $<HTMLVideoElement>('[data-video]'), fill = $<HTMLVideoElement>('[data-fill]');
  const copy = $<HTMLElement>('[data-copy]'), chapterEl = $<HTMLElement>('[data-chapter]');
  const marks = $<HTMLElement>('[data-marks]'), count = $<HTMLElement>('[data-count]');
  const controls = $<HTMLElement>('[data-controls]'), finale = $<HTMLElement>('[data-finale]');
  const nextBtn = $<HTMLButtonElement>('[data-next]'), titleWord = $<HTMLElement>('[data-title]');
  film.style.setProperty('--mask', ARCH);
  film.style.setProperty('--mask2', SOFT_RECT);

  const AMB = 0.5;
  const resize = () => { amb.width = Math.round(innerWidth * AMB); amb.height = Math.round(innerHeight * AMB); fitCanvas(storm); fitCanvas(trail); };
  resize(); addEventListener('resize', resize);

  // ------------------------------------------------------------------ ambient room
  type Amb = Petal & { kind: 'petal' | 'dust' | 'confetti' | 'balloon'; z: number; life: number };
  const ambient: Amb[] = [];
  let ambAcc = 0, ambLast = 0;
  const spawnAmb = (anywhere = false) => {
    const z = Math.random();
    const r = Math.random();
    if (party) {
      if (r < 0.12) ambient.push({ kind: 'balloon', x: Math.random() * innerWidth, y: innerHeight + 80, vx: (Math.random() - .5) * .2, vy: -(0.35 + z * 0.6), rot: 0, flip: Math.random() * 6, vf: .02, s: 14 + z * 22, pal: Math.floor(Math.random() * 7), z, life: 0 });
      else if (r < 0.62) ambient.push({ kind: 'confetti', x: Math.random() * innerWidth, y: anywhere ? Math.random() * innerHeight : -10, vx: (Math.random() - .5) * .4, vy: 0.5 + z * 0.7, rot: Math.random() * 6, vr: (Math.random() - .5) * .08, flip: Math.random() * 6, vf: .08 + Math.random() * .08, s: 5 + z * 7, pal: Math.floor(Math.random() * 7), z, life: 0 });
      else ambient.push({ kind: 'dust', x: Math.random() * innerWidth, y: anywhere ? Math.random() * innerHeight : innerHeight + 10, vx: (Math.random() - .5) * .15, vy: -0.1 - Math.random() * .25, rot: 0, flip: Math.random() * 6.28, s: 0.6 + Math.random() * 1.8, pal: 0, z, life: 0 });
      return;
    }
    if (r < 0.45) ambient.push({ kind: 'dust', x: Math.random() * innerWidth, y: anywhere ? Math.random() * innerHeight : innerHeight + 10, vx: (Math.random() - .5) * .15, vy: -0.08 - Math.random() * .2, rot: 0, flip: Math.random() * 6.28, s: 0.6 + Math.random() * 1.8, pal: 0, z, life: 0 });
    else ambient.push({ kind: 'petal', x: Math.random() * innerWidth, y: anywhere ? Math.random() * innerHeight : -30, vx: (Math.random() - .5) * .4, vy: 0.4 + z * 0.9, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .04, flip: Math.random() * 6.28, vf: .02 + Math.random() * .04, s: 5 + z * 13, pal: Math.floor(Math.random() * 4), z, life: 0, sway: Math.random() * 6 });
  };
  const ambientTick = (t: number) => {
    requestAnimationFrame(ambientTick);
    if (t - ambLast < 30) return;                                    // ~33 updates a second on any screen
    const dt = Math.min(80, t - (ambLast || t)); ambLast = t; ambAcc += dt;
    if (ambAcc > (party ? 120 : 140) * (light ? 1.6 : 1) && ambient.length < (party ? 70 : 55) * (light ? .55 : 1)) { ambAcc = 0; spawnAmb(); }
    actx.clearRect(0, 0, amb.width, amb.height);
    for (let i = ambient.length - 1; i >= 0; i--) {
      const p = ambient[i]; p.life++;
      if (p.kind === 'dust') {
        p.x += p.vx! * 2; p.y += p.vy! * 2; p.flip += .1;
        const a = (0.35 + 0.65 * Math.abs(Math.sin(p.flip))) * (0.4 + p.z * 0.6);
        actx.fillStyle = party ? `rgba(240, 220, 170, ${a})` : `rgba(232, 205, 150, ${a})`;
        actx.beginPath(); actx.arc(p.x * AMB, p.y * AMB, Math.max(.6, p.s * AMB), 0, 6.283); actx.fill();
        actx.fillStyle = `rgba(240, 215, 160, ${a * .18})`; actx.beginPath(); actx.arc(p.x * AMB, p.y * AMB, p.s * 3.2 * AMB, 0, 6.283); actx.fill();
        if (p.y < -20) ambient.splice(i, 1);
        continue;
      }
      p.flip += (p.vf || .03) * 2; p.rot += (p.vr || 0) * 2;
      if (p.kind === 'balloon') { p.x += (p.vx! + Math.sin(p.flip) * .3) * 2; p.y += p.vy! * 2; drawBalloon(actx, p, 0.35 + p.z * 0.55, AMB); if (p.y < -120) ambient.splice(i, 1); continue; }
      p.sway = (p.sway || 0) + .05;
      p.x += (p.vx! + Math.sin(p.sway) * (0.3 + p.z * 0.6)) * 2; p.y += p.vy! * 2;
      const alpha = Math.min(1, p.life / 15) * (0.35 + p.z * 0.65);
      if (p.kind === 'confetti') drawConfetti(actx, p, alpha, AMB); else drawPetal(actx, p, alpha, AMB);
      if (p.y > innerHeight + 40) ambient.splice(i, 1);
    }
  };

  // ------------------------------------------------------------------ cursor trail (petals or confetti)
  const trailP: Petal[] = [];
  let trailDirty = false, trailLast = 0;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduce) return;
    for (let k = 0; k < 2; k++) trailP.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * 1.2, vy: Math.random() * .8, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .1, flip: Math.random() * 6, vf: .1, s: 3 + Math.random() * 4, pal: Math.floor(Math.random() * 7), life: 0 });
    if (trailP.length > 80) trailP.splice(0, trailP.length - 80);
  });
  const trailTick = () => {
    requestAnimationFrame(trailTick);
    if (!trailP.length) { if (trailDirty) { tctx.clearRect(0, 0, trail.width, trail.height); trailDirty = false; } return; }
    const now = performance.now(); if (now - trailLast < 15) return; trailLast = now;
    trailDirty = true;
    tctx.clearRect(0, 0, trail.width, trail.height);
    for (let i = trailP.length - 1; i >= 0; i--) {
      const p = trailP[i]; p.life++; p.x += p.vx!; p.y += p.vy!; p.vy! += .03; p.rot += p.vr!; p.flip += p.vf!;
      const a = Math.max(0, 1 - p.life / 50);
      party ? drawConfetti(tctx, p, a) : drawPetal(tctx, p, a);
      if (p.life > 50) trailP.splice(i, 1);
    }
  };

  // ------------------------------------------------------------------ the opening: name forms from petals / confetti
  let parts: Petal[] = [];
  const drawStorm = () => {
    sctx.clearRect(0, 0, storm.width, storm.height);
    for (const p of parts) {
      if (p.kind === 'balloon') drawBalloon(sctx, p, p.a ?? 1);
      else if (p.kind === 'confetti') drawConfetti(sctx, p, p.a ?? 1);
      else drawPetal(sctx, p, p.a ?? 1);
    }
  };
  const textTargets = (word: string, n: number) => {
    const c = document.createElement('canvas'), w = Math.min(innerWidth * .92, 1400), h = w * .3;
    c.width = w; c.height = h;
    const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `italic 400 ${h * .74}px Cormorant, Georgia, serif`; x.fillText(word, w / 2, h / 2);
    const d = x.getImageData(0, 0, w, h).data, pts: [number, number][] = [];
    for (let y = 0; y < h; y += 4) for (let xx = 0; xx < w; xx += 4) if (d[(y * w + xx) * 4 + 3] > 128) pts.push([xx, y]);
    const ox = (innerWidth - w) / 2, oy = innerHeight * .4 - h / 2;
    return Array.from({ length: n }, () => { const p = pts[Math.floor(Math.random() * pts.length)] || [w / 2, h / 2]; return [ox + p[0], oy + p[1]] as [number, number]; });
  };

  async function opening() {
    const N = light ? Math.min(300, Math.floor((innerWidth * innerHeight) / 1500)) : Math.min(850, Math.floor((innerWidth * innerHeight) / 1700));
    const T = light ? 0.6 : 1;   // phones: about 3 s instead of 6
    const from = JSON.parse(sessionStorage.getItem('bloom-from') || 'null');
    sessionStorage.removeItem('bloom-from');
    const ox = (from?.x ?? .5) * innerWidth, oy = (from?.y ?? .5) * innerHeight;
    // the screen starts covered with rose petals (continuing the storm from the rose), or bursts from the centre
    parts = Array.from({ length: N }, () => ({ kind: 'petal', x: from ? Math.random() * innerWidth : ox, y: from ? Math.random() * innerHeight : oy, rot: Math.random() * 6.28, flip: Math.random() * 6.28, s: 9 + Math.random() * 20, pal: Math.floor(Math.random() * 4), ang: Math.random() * 6.28, sp: 2 + Math.random() * 9 }));
    if (!from) {
      const maxR = Math.hypot(innerWidth, innerHeight);
      await tween(1100 * T, (k) => { for (const p of parts) { const rr = ease.outExpo(k) * maxR * (0.25 + p.sp / 11) * .7, an = p.ang + k * 2.2; p.x = ox + Math.cos(an) * rr; p.y = oy + Math.sin(an) * rr; p.rot += .04; p.flip += .08; } drawStorm(); }, ease.linear);
    } else drawStorm();

    const targets = textTargets(album.name, parts.length);
    if (party) {
      // every petal pops into a piece of confetti; balloons rise from below
      for (const p of parts) { p.kind = 'confetti'; p.pal = Math.floor(Math.random() * 7); p.s = 6 + Math.random() * 6; p.vx = (Math.random() - .5) * 14; p.vy = (Math.random() - .5) * 14; }
      const balloons: Petal[] = Array.from({ length: light ? 16 : 34 }, (_, i) => ({ kind: 'balloon', x: Math.random() * innerWidth, y: innerHeight + 60 + Math.random() * 500, vy: -(5 + Math.random() * 5), flip: Math.random() * 6, rot: 0, s: 26 + Math.random() * 30, pal: i % 7 }));
      parts.push(...balloons);
      await tween(700 * T, () => { for (const p of parts) { if (p.kind === 'balloon') { p.y += p.vy!; p.flip += .05; } else { p.x += p.vx!; p.y += p.vy!; p.vx! *= .9; p.vy! *= .9; p.rot += .2; p.flip += .3; } } drawStorm(); }, ease.linear);
    }
    // swirl in and gather into the album's name
    const pieces = parts.filter((p) => p.kind !== 'balloon');
    pieces.forEach((p, i) => { p.fx = p.x; p.fy = p.y; p.tx = targets[i][0]; p.ty = targets[i][1]; p.s0 = p.s; });
    await tween(1500 * T, (k) => {
      for (const p of parts) {
        if (p.kind === 'balloon') { p.y += p.vy!; p.flip += .05; continue; }
        const mx = p.fx + (p.tx - p.fx) * k, my = p.fy + (p.ty - p.fy) * k, orbit = Math.sin(k * Math.PI) * 140, an = k * 5 + p.ang;
        p.x = mx + Math.cos(an) * orbit; p.y = my + Math.sin(an) * orbit * .6;
        p.s = p.s0 * (1 - k) + (party ? 4 : 4.5) * k; p.rot += .06 * (1 - k); p.flip += .1 * (1 - k);
      }
      drawStorm();
    }, ease.inOutCubic);
    titleWord.classList.add('on');
    await tween(900 * T, () => { for (const p of parts) { if (p.kind === 'balloon') { p.y += p.vy!; p.flip += .05; } else { p.flip += .05; p.x += Math.sin(p.flip) * .15; } } drawStorm(); });
    // let go: they rain away (confetti flutters down, petals fall)
    for (const p of pieces) { p.vx = (Math.random() - .5) * 3; p.vy = -2 - Math.random() * 4; p.vr = (Math.random() - .5) * .2; }
    await tween(1600 * T, (k) => {
      for (const p of parts) {
        if (p.kind === 'balloon') { p.y += p.vy!; continue; }
        p.vy! += party ? .14 : .22; p.vx! *= party ? .985 : 1; p.x += p.vx! + (party ? Math.sin(p.flip) * .8 : 0); p.y += p.vy!; p.rot += p.vr!; p.flip += party ? .25 : .12;
        p.s = Math.min(p.s + .15, p.s0 * .7); p.a = 1 - k;
      }
      drawStorm();
    }, ease.linear);
    parts = []; drawStorm();
    titleWord.classList.add('out');
    await wait(250);
  }

  // ------------------------------------------------------------------ chapters
  let idx = 0, busy = false;
  const words = (html: string) => html.replace(/(<em>)?([^<\s]+)(<\/em>)?/g, (_m, a, w, b) => `<span class="w">${a || ''}${w}${b || ''}</span>`);
  const markSvg = party
    ? '<svg viewBox="0 0 32 38"><g class="balloon"><path d="M16 30 C9 25 6 17 6 12 C6 6 10.5 2 16 2 C21.5 2 26 6 26 12 C26 17 23 25 16 30Z" fill="#E9CF8F"/><ellipse cx="12" cy="9" rx="2" ry="3.4" fill="#fff" opacity=".55"/></g><path d="M16 30 C14 33 18 35 16 38" stroke="#C9CDD2" fill="none"/></svg>'
    : '<svg viewBox="0 0 32 32"><path class="p p1" d="M16 24 C9 18 9 8 16 4 C16 11 16 17 16 24Z"/><path class="p p2" d="M16 24 C23 18 23 8 16 4 C16 11 16 17 16 24Z"/><path d="M16 24 C14 27 16 31 16 31" stroke="#5E7A3A" fill="none"/><path class="p" d="M16 25 C12 20 13 10 16 7 C19 10 20 20 16 25Z" style="fill:#8E1B2E"/></svg>';

  function buildMarks() {
    marks.innerHTML = '';
    album.chapters.forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', `Chapter ${i + 1}`); b.innerHTML = markSvg;
      b.addEventListener('click', () => go(i));
      marks.appendChild(b);
    });
  }
  function render(i: number) {
    idx = i;
    const c = album.chapters[i];
    const ev = album.event;
    const facts = ev ? `<dl class="facts">
        <div><dt>Occasion</dt><dd>${ev.occasion}${ev.theme ? ` · <em>${ev.theme}</em>` : ''}</dd></div>
        ${ev.place ? `<div><dt>Place</dt><dd>${ev.place}</dd></div>` : ''}${ev.date ? `<div><dt>When</dt><dd>${ev.date}</dd></div>` : ''}${ev.guests ? `<div><dt>Guests</dt><dd>${ev.guests}</dd></div>` : ''}
        <div><dt>Palette</dt><dd class="swatches">${ev.palette.map((p) => `<span title="${p.name}" style="--c:${p.hex}"></span>`).join('')}<small>${ev.palette.map((p) => p.name).join(', ')}</small></dd></div>
        <div class="hl"><dt>Highlights</dt><dd>${ev.highlights.join(' · ')}</dd></div>
      </dl>` : '';
    copy.innerHTML = `<p class="label kicker">${c.kicker} · ${album.name}</p><h2>${words(c.title)}</h2><p class="text">${words(c.text)}</p>${facts}`;
    copy.style.setProperty('--rule', '0');
    requestAnimationFrame(() => { copy.style.setProperty('--rule', '1'); copy.querySelectorAll('.w').forEach((w, k) => setTimeout(() => w.classList.add('in'), 120 + k * 38)); });
    film.style.setProperty('--bloom', '.08'); film.style.setProperty('--fo', '0');
    video.poster = c.poster;
    if (!video.src.endsWith(c.video)) video.src = c.video;
    if (reduce) video.pause();               // less motion: the still picture, until they tap to watch it full size
    else video.play().catch(() => {});
    glow.classList.add('on');
    [...marks.children].forEach((b, k) => b.classList.toggle('on', k <= i));
    count.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b> / ${String(album.chapters.length).padStart(2, '0')}`;
    nextBtn.innerHTML = i === album.chapters.length - 1 ? 'Plan yours <span>→</span>' : 'Next chapter <span>→</span>';
  }
  async function go(i: number, first = false) {
    if (busy) return; busy = true; fullView(false);
    if (i >= album.chapters.length) { await wave(); showFinale(); busy = false; return; }
    finale.classList.remove('on'); chapterEl.classList.add('on'); controls.style.opacity = '1'; count.style.opacity = '1';
    if (first) render(i); else await wave(() => render(i));
    await tween(reduce ? 1 : 1600, (k) => { film.style.setProperty('--bloom', (0.08 + 0.92 * ease.outBack(k)).toFixed(4)); film.style.setProperty('--fo', Math.min(1, k * 2).toFixed(3)); }, ease.linear);
    busy = false;
  }
  // between chapters: a diagonal wave of petals, or balloons rising with a sprinkle of confetti
  async function wave(swap?: () => void) {
    if (reduce) { swap?.(); return; }
    resize();
    let swapped = false;
    if (party) {
      parts = Array.from({ length: light ? 36 : 70 }, (_, i) => ({ kind: 'balloon', x: Math.random() * innerWidth, y: innerHeight + 80 + Math.random() * innerHeight * .8, vy: -(11 + Math.random() * 8), flip: Math.random() * 6, rot: 0, s: 30 + Math.random() * 34, pal: i % 7 }));
      parts.push(...Array.from({ length: light ? 70 : 160 }, () => ({ kind: 'confetti', x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .6, vx: (Math.random() - .5) * 2, vy: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, flip: Math.random() * 6, vf: .25, s: 6 + Math.random() * 6, pal: Math.floor(Math.random() * 7) })));
      await tween(1500, (k) => {
        for (const p of parts) { if (p.kind === 'balloon') { p.y += p.vy!; p.flip += .05; } else { p.x += p.vx! + Math.sin(p.flip) * .8; p.y += p.vy!; p.rot += p.vr!; p.flip += p.vf!; } }
        if (!swapped && k > .45) { swapped = true; swap?.(); }
        drawStorm();
      }, ease.linear);
    } else {
      const diag = innerWidth + innerHeight;
      parts = Array.from({ length: light ? 200 : 480 }, () => ({ kind: 'petal', off: Math.random() * .35, lane: Math.random() * diag, rot: Math.random() * 6.28, flip: Math.random() * 6.28, s: 10 + Math.random() * 22, pal: Math.floor(Math.random() * 4), wob: Math.random() * 6.28, x: -100, y: -100 }));
      await tween(1500, (k) => {
        for (const p of parts) {
          const kk = Math.max(0, Math.min(1, (k - p.off) / .65)), d = -300 + kk * (diag + 600);
          p.x = d - p.lane * .5 + Math.sin(p.wob + kk * 6) * 40; p.y = p.lane * .7 - d * .3 + Math.cos(p.wob + kk * 5) * 30;
          p.rot += .08; p.flip += .12; p.a = kk > 0 && kk < 1 ? 1 : 0;
        }
        if (!swapped && k > .45) { swapped = true; swap?.(); }
        drawStorm();
      }, ease.linear);
    }
    parts = []; drawStorm();
  }
  function showFinale() {
    chapterEl.classList.remove('on'); video.pause(); glow.classList.remove('on');
    controls.style.opacity = album.chapters.length ? '1' : '0'; count.style.opacity = '0';
    finale.classList.add('on');
    if (party && !reduce) cannons();
  }
  // confetti cannons from both lower corners
  async function cannons() {
    resize();
    parts = [];
    for (const side of [0, 1]) for (let i = 0; i < (light ? 70 : 160); i++) {
      const an = (side ? -1 : 1) * (0.35 + Math.random() * .5) - Math.PI / 2, sp = 12 + Math.random() * 14;
      parts.push({ kind: 'confetti', x: side ? innerWidth + 10 : -10, y: innerHeight + 10, vx: (side ? -1 : 1) * Math.abs(Math.cos(an)) * sp, vy: Math.sin(an) * sp, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, flip: Math.random() * 6, vf: .25, s: 6 + Math.random() * 7, pal: Math.floor(Math.random() * 7) });
    }
    await tween(3200, (k) => { for (const p of parts) { p.vy! += .32; p.vx! *= .985; p.vy! *= .985; p.x += p.vx! + Math.sin(p.flip) * .6; p.y += p.vy!; p.rot += p.vr!; p.flip += p.vf!; p.a = k > .7 ? (1 - k) / .3 : 1; } drawStorm(); }, ease.linear);
    parts = []; drawStorm();
  }

  // ------------------------------------------------------------------ full-size view, glow, input
  function fullView(on: boolean) {
    if (root.classList.contains('full') === on) return;
    const a = stage.getBoundingClientRect();
    root.classList.toggle('full', on);
    const b = stage.getBoundingClientRect();
    if (!reduce) stage.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (on) { if (reduce) video.play().catch(() => {}); fill.src = video.currentSrc || video.src; fill.currentTime = video.currentTime; fill.play().catch(() => {}); }
    else { if (reduce) video.pause(); fill.pause(); fill.removeAttribute('src'); fill.load(); }
  }
  stage.addEventListener('click', () => fullView(!root.classList.contains('full')));
  stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fullView(!root.classList.contains('full')); } });
  gctx.filter = 'blur(9px) saturate(1.4) brightness(.6)';
  setInterval(() => { if (video.readyState >= 2 && !video.paused) gctx.drawImage(video, -20, -20, 200, 130); }, 300);
  nextBtn.addEventListener('click', () => (idx === album.chapters.length - 1 && finale.classList.contains('on') ? null : go(idx + 1)));
  const formOpen = () => !!document.querySelector('dialog[open]');   // the Plan popup is open: leave keys, wheel and swipes to it
  addEventListener('keydown', (e) => {
    if (formOpen()) return;
    if (e.key === 'Escape') fullView(false);
    if (e.key === 'ArrowRight') go(idx + 1);
    if (e.key === 'ArrowLeft' && idx > 0) go(idx - 1);
  });
  let wheelLock = 0;
  addEventListener('wheel', (e) => { if (formOpen() || Date.now() < wheelLock || !album.chapters.length) return; wheelLock = Date.now() + 1800; e.deltaY > 0 ? go(idx + 1) : idx > 0 && go(idx - 1); }, { passive: true });
  let touchY: number | null = null;
  addEventListener('touchstart', (e) => (touchY = e.touches[0].clientY), { passive: true });
  addEventListener('touchend', (e) => { if (touchY == null || formOpen()) { touchY = null; return; } const d = touchY - e.changedTouches[0].clientY; if (Math.abs(d) > 50 && album.chapters.length) d > 0 ? go(idx + 1) : idx > 0 && go(idx - 1); touchY = null; });
  addEventListener('pointermove', (e) => { if (root.classList.contains('full') || reduce) return; film.style.transform = `rotateX(${(e.clientY / innerHeight - .5) * -10}deg) rotateY(${(e.clientX / innerWidth - .5) * 14}deg)`; });

  // ------------------------------------------------------------------ start
  (async () => {
    // fetch the first film straight away so it is ready when the opening ends
    if (album.chapters[0]) { video.preload = 'auto'; video.poster = album.chapters[0].poster; video.src = album.chapters[0].video; video.load(); }
    const skip = () => { skipping = true; };
    root.addEventListener('pointerdown', skip, { once: true });
    for (let i = 0; i < (light ? 12 : 26); i++) spawnAmb(true);
    if (!reduce) { requestAnimationFrame(ambientTick); requestAnimationFrame(trailTick); }
    await document.fonts.ready;
    if (!reduce) await opening();
    skipping = false; root.removeEventListener('pointerdown', skip);
    parts = []; drawStorm(); titleWord.classList.remove('on'); titleWord.classList.add('out');
    buildMarks();
    if (!album.chapters.length) { showFinale(); return; }
    go(0, true);
  })();
}
