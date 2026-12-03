// =============================================================================
// PIXEL RUNNER — a one-button endless runner in plain JavaScript + <canvas>.
//
// Concepts to look for (search for "LEARN:"):
//   1. The game loop with a fixed timestep
//   2. Rendering at a tiny resolution and scaling up (crisp pixel art)
//   3. Sprites defined as text, pre-rendered to off-screen canvases
//   4. Gravity, variable jump height, coyote time, and jump buffering
//   5. Axis-aligned bounding box (AABB) collision
//   6. Procedural level generation that stays fair
//   7. "Juice": screen shake, hit-stop, squash & stretch, particles, parallax
// =============================================================================
'use strict';

// ---------------------------------------------------------------------------
// LEARN 2: Render at a tiny fixed resolution, then let CSS scale it up.
// Every coordinate in this file is in "game pixels" (192 x 108).
// ---------------------------------------------------------------------------
const W = 192;
const H = 108;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
ctx.imageSmoothingEnabled = false;

function fitToWindow() {
  // Integer scaling keeps every game pixel the same size (no wobbly pixels).
  const scale = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
  canvas.style.width = W * scale + 'px';
  canvas.style.height = H * scale + 'px';
}
addEventListener('resize', fitToWindow);
fitToWindow();

// ---------------------------------------------------------------------------
// Palette (Sweetie 16 by GrafxKid — a popular free 16-color palette).
// Restricting yourself to a small palette is the fastest way to look "retro".
// ---------------------------------------------------------------------------
const PAL = {
  k: '#1a1c2c', // near-black
  d: '#5d275d', // plum
  r: '#b13e53', // red
  o: '#ef7d57', // orange
  y: '#ffcd75', // yellow
  L: '#a7f070', // lime
  g: '#38b764', // green
  G: '#257179', // teal
  p: '#29366f', // navy
  b: '#3b5dc9', // blue
  s: '#41a6f6', // sky
  c: '#73eff7', // cyan
  w: '#f4f4f4', // white
  l: '#94b0c2', // light gray
  n: '#566c86', // gray
  m: '#333c57', // dark gray
};

// ---------------------------------------------------------------------------
// LEARN 3: Sprites as strings. Each character is one pixel, '.' is transparent.
// We draw each sprite once into a small off-screen canvas, then blit it with
// drawImage every frame (much faster than drawing pixel by pixel).
// ---------------------------------------------------------------------------
function makeSprite(rows) {
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      g.fillStyle = PAL[ch];
      g.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

const SPR = {
  run1: makeSprite([
    '..kkkkk.',
    '.kyyyyyk',
    'kyyyywkk',
    'kyyyyyyk',
    'koyyyyok',
    '.kkyyyk.',
    '.k.kk.k.',
    '.kk..kk.',
  ]),
  run2: makeSprite([
    '..kkkkk.',
    '.kyyyyyk',
    'kyyyywkk',
    'kyyyyyyk',
    'koyyyyok',
    '.kkyyyk.',
    '..kk.k..',
    '..k..kk.',
  ]),
  jump: makeSprite([
    '..kkkkk.',
    '.kyyyyyk',
    'kyyyywkk',
    'kyyyyyyk',
    'koyyyyok',
    '.kkyyyk.',
    'kk....kk',
    '........',
  ]),
  spike: makeSprite([
    '..k..',
    '.kwk.',
    'kwwlk',
    'krrrk',
  ]),
};

// ---------------------------------------------------------------------------
// A tiny 3x5 pixel font. Each glyph is 15 bits, read left-to-right, top-down.
// ---------------------------------------------------------------------------
const FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111',
  '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
  '6': '111100111101111', '7': '111001001010010', '8': '111101111101111',
  '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011',
  D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111',
  J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111',
  V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  ' ': '000000000000000', ':': '000010000010000', '-': '000000111000000',
  '!': '010010010000010', '.': '000000000000010', '/': '001001010100100',
};

function textWidth(str, scale = 1) {
  return (str.length * 4 - 1) * scale;
}

function drawText(str, x, y, color = PAL.w, scale = 1, align = 'left', shadow = true) {
  str = str.toUpperCase();
  if (align === 'center') x -= Math.floor(textWidth(str, scale) / 2);
  if (align === 'right') x -= textWidth(str, scale);
  if (shadow) drawText(str, x + scale, y + scale, PAL.k, scale, 'left', false);
  ctx.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const glyph = FONT[str[i]] || FONT[' '];
    for (let b = 0; b < 15; b++) {
      if (glyph[b] === '1') {
        ctx.fillRect(x + i * 4 * scale + (b % 3) * scale, y + Math.floor(b / 3) * scale, scale, scale);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (a, n) => ((a % n) + n) % n;
// A cheap deterministic "random" from a number — same input, same output.
// Used so ground texture and stars don't flicker every frame.
const hash = (n) => { const h = Math.sin(n * 12.9898) * 43758.5453; return h - Math.floor(h); };

// Best score survives reloads (wrapped in try/catch: storage can be blocked).
function loadBest() { try { return Number(localStorage.getItem('pixelRunnerBest')) || 0; } catch { return 0; } }
function saveBest(v) { try { localStorage.setItem('pixelRunnerBest', String(v)); } catch { /* ignore */ } }

// ---------------------------------------------------------------------------
// Physics tuning. All values are "per tick" (one tick = 1/60 s).
// Tweak these and feel how the game changes — it's the best way to learn.
// ---------------------------------------------------------------------------
const GRAVITY = 0.2;
const JUMP_VELOCITY = -3.4;  // peak height ≈ v² / (2g) ≈ 29 px
const JUMP_CUT = -1.3;       // releasing early clamps upward speed to this
const MAX_FALL = 5;
const COYOTE_TICKS = 6;      // you can still jump this long after leaving a ledge
const BUFFER_TICKS = 7;      // a press this early before landing still counts
const PLAYER_X = 40;         // player's fixed position on screen
const PW = 8, PH = 8;        // player sprite size

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
let state = 'title';   // 'title' | 'play' | 'dead'
let camX, speed, scroll = 0, tick = 0;
let player, platforms, particles, nextX, lastY;
let shake = 0, hitstop = 0, flash = 0, deadTimer = 0;
let score = 0, best = loadBest(), newBest = false;

function reset() {
  camX = 0;
  speed = 1.3;
  particles = [];
  score = 0;
  newBest = false;
  platforms = [{ x: -40, w: 240, y: 80, spikes: [] }];
  nextX = 200;
  lastY = 80;
  player = {
    y: 80 - PH, vy: 0,
    grounded: true, coyote: 0, buffer: 0,
    sx: 1, sy: 1,       // squash & stretch scale
    anim: 0,
  };
}

// ---------------------------------------------------------------------------
// LEARN 6: Procedural generation. We only generate what's about to scroll on
// screen. The trick is making it *fair*: gap sizes and height changes are
// derived from the jump physics, so every gap is actually clearable.
// ---------------------------------------------------------------------------
function generate() {
  while (nextX < camX + W + 64) {
    const difficulty = clamp(camX / 6000, 0, 1);

    // Height change from the last platform (negative = higher up).
    const y = clamp(lastY + randInt(-14, 14), 66, 96);

    // A full jump keeps you airborne ~34 ticks; use ~55% of that distance
    // so gaps are hard but never impossible. Upward jumps get shorter gaps.
    const airTime = (2 * -JUMP_VELOCITY) / GRAVITY;
    let maxGap = airTime * speed * 0.55 * (0.45 + 0.55 * difficulty);
    if (y < lastY) maxGap *= 0.7;
    const gap = Math.random() < 0.2 ? 0 : randInt(12, Math.max(12, Math.floor(maxGap)));

    const w = randInt(5, 15) * 8;
    const x = nextX + gap;

    // Spikes: never right at the edges, so you always have room to react.
    const spikes = [];
    if (w >= 56 && Math.random() < 0.3 + 0.5 * difficulty) {
      const clusters = w >= 96 && difficulty > 0.3 ? 2 : 1;
      const zone = (w - 48) / clusters;
      for (let c = 0; c < clusters; c++) {
        const count = randInt(1, 1 + Math.round(difficulty * 2));
        const start = 24 + c * zone + randInt(0, Math.max(0, Math.floor(zone - count * 5)));
        for (let i = 0; i < count; i++) spikes.push(Math.floor(start) + i * 5);
      }
    }

    platforms.push({ x, w, y, spikes });
    nextX = x + w;
    lastY = y;
  }
  // Forget platforms that have scrolled off the left edge.
  platforms = platforms.filter((p) => p.x + p.w > camX - 32);
}

// ---------------------------------------------------------------------------
// Particles: tiny squares with velocity, gravity and a lifetime.
// Stored in world coordinates so they stay where they were spawned.
// ---------------------------------------------------------------------------
function spawn(x, y, n, opts = {}) {
  for (let i = 0; i < n; i++) {
    const life = randInt(opts.lifeMin ?? 10, opts.lifeMax ?? 22);
    particles.push({
      x, y,
      vx: rand(opts.vxMin ?? -0.6, opts.vxMax ?? 0.6),
      vy: rand(opts.vyMin ?? -0.8, opts.vyMax ?? -0.1),
      g: opts.gravity ?? 0.05,
      life, max: life,
      color: opts.colors ? opts.colors[randInt(0, opts.colors.length - 1)] : PAL.l,
      size: opts.size ?? 1,
    });
  }
}

function updateParticles() {
  for (const p of particles) {
    p.vy += p.g;
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
  }
  particles = particles.filter((p) => p.life > 0);
}

// ---------------------------------------------------------------------------
// Input: one button. Space / Up / W, mouse click, or touch.
// ---------------------------------------------------------------------------
const input = { held: false };
const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);

function press() {
  input.held = true;
  if (state === 'title') start();
  else if (state === 'play') player.buffer = BUFFER_TICKS; // LEARN 4: jump buffering
  else if (state === 'dead' && deadTimer > 30) start();
}
function release() { input.held = false; }

addEventListener('keydown', (e) => {
  if (!JUMP_KEYS.has(e.code)) return;
  e.preventDefault();
  if (!e.repeat) press();
});
addEventListener('keyup', (e) => { if (JUMP_KEYS.has(e.code)) release(); });
addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
addEventListener('blur', release);

function start() {
  reset();
  state = 'play';
}

function die() {
  state = 'dead';
  deadTimer = 0;
  hitstop = 6;   // freeze a few frames — makes the hit feel heavy
  shake = 6;
  flash = 3;
  const wx = camX + PLAYER_X + PW / 2;
  spawn(wx, player.y + PH / 2, 28, {
    vxMin: -2, vxMax: 2, vyMin: -2.6, vyMax: 0.4, gravity: 0.12,
    lifeMin: 20, lifeMax: 45, colors: [PAL.y, PAL.o, PAL.k, PAL.w], size: 2,
  });
  if (score > best) {
    best = score;
    newBest = true;
    saveBest(best);
  }
}

// ---------------------------------------------------------------------------
// One simulation step (called exactly 60 times per second).
// ---------------------------------------------------------------------------
function update() {
  tick++;
  if (shake > 0) shake = Math.max(0, shake - 0.4);
  if (flash > 0) flash--;
  updateParticles();

  if (state === 'title') {
    scroll += 0.5;
    player.anim += 0.12;
    return;
  }
  if (state === 'dead') {
    deadTimer++;
    return;
  }

  // --- Scroll the world, speeding up over time ---
  speed = 1.3 + Math.min(1.4, camX / 5000);
  camX += speed;
  scroll += speed;
  generate();
  score = Math.floor(camX / 8);

  const p = player;

  // --- LEARN 4: Coyote time & jump buffering ---
  // Buffer: a press shortly *before* landing still jumps.
  // Coyote: a press shortly *after* running off a ledge still jumps.
  if (p.buffer > 0) p.buffer--;
  if (p.grounded) p.coyote = COYOTE_TICKS;
  else if (p.coyote > 0) p.coyote--;

  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = JUMP_VELOCITY;
    p.grounded = false;
    p.coyote = 0;
    p.buffer = 0;
    p.sx = 0.7; p.sy = 1.4; // stretch tall on takeoff
    spawn(camX + PLAYER_X + 4, p.y + PH, 5, { vxMin: -1, vxMax: 0.2, colors: [PAL.l, PAL.w] });
  }

  // Variable jump height: let go early and you stop rising sooner.
  if (!input.held && p.vy < JUMP_CUT) p.vy = JUMP_CUT;

  // --- Gravity & vertical movement ---
  p.vy = Math.min(p.vy + GRAVITY, MAX_FALL);
  const oldBottom = p.y + PH;
  p.y += p.vy;

  // --- LEARN 5: AABB collision against platforms ---
  // Player hitbox is slightly smaller than the sprite (feels fairer).
  const left = camX + PLAYER_X + 1;
  const right = camX + PLAYER_X + PW - 1;
  const wasGrounded = p.grounded;
  p.grounded = false;

  for (const pl of platforms) {
    if (right <= pl.x || left >= pl.x + pl.w) continue; // no horizontal overlap

    const bottom = p.y + PH;
    if (p.vy >= 0 && oldBottom <= pl.y + 0.01 && bottom >= pl.y) {
      // Landed on top.
      if (!wasGrounded && p.vy > 1.2) {
        p.sx = 1.4; p.sy = 0.65; // squash wide on landing
        shake = Math.max(shake, 1.5);
        spawn(camX + PLAYER_X + 4, pl.y, 6, { vxMin: -1.2, vxMax: 1.2, vyMin: -0.6, colors: [PAL.l, PAL.w] });
      }
      p.y = pl.y - PH;
      p.vy = 0;
      p.grounded = true;
    } else if (bottom > pl.y + 2) {
      return die(); // ran face-first into the side of a platform
    }

    // Spikes (hitbox a little smaller than the art).
    for (const sx of pl.spikes) {
      const sl = pl.x + sx + 1, sr = pl.x + sx + 4, st = pl.y - 3;
      if (right > sl && left < sr && p.y + PH > st) return die();
    }
  }

  if (p.y > H + 8) return die(); // fell into a pit

  // --- Animation & ambient dust ---
  if (p.grounded) {
    p.anim += speed * 0.12;
    if (tick % 7 === 0) spawn(camX + PLAYER_X + 1, p.y + PH, 1, { vxMin: -0.6, vxMax: -0.2, vyMin: -0.4, vyMax: -0.1, lifeMax: 14 });
  }
  // Ease squash & stretch back toward 1.
  p.sx += (1 - p.sx) * 0.2;
  p.sy += (1 - p.sy) * 0.2;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
const STARS = Array.from({ length: 36 }, (_, i) => ({
  x: hash(i + 1) * W * 2,
  y: hash(i + 101) * 50,
  twinkle: hash(i + 201) * 100,
}));

function drawSky() {
  // Flat color bands with a checkerboard "dither" between them — classic 8-bit.
  const bands = [[PAL.k, 0, 26], [PAL.p, 26, 52], [PAL.d, 52, H]];
  for (const [color, y0, y1] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(-8, y0, W + 16, y1 - y0);
  }
  for (const [upper, y] of [[PAL.k, 26], [PAL.p, 52]]) {
    ctx.fillStyle = upper;
    for (let row = 0; row < 2; row++) {
      for (let x = -8 + ((row + y) % 2); x < W + 8; x += 2) ctx.fillRect(x, y + row * 2, 1, 1);
    }
  }

  // Stars, drifting very slowly (far away = slow).
  for (const s of STARS) {
    const x = Math.floor(mod(s.x - scroll * 0.05, W * 2)) - 8;
    if (x > W + 8) continue;
    ctx.fillStyle = Math.sin(tick * 0.05 + s.twinkle) > 0.6 ? PAL.w : PAL.n;
    ctx.fillRect(x, Math.floor(s.y), 1, 1);
  }

  // Moon
  const mx = 156, my = 18, r = 7;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      const crater = (x - 2) ** 2 + (y + 1) ** 2 < 4 || (x + 3) ** 2 + (y - 3) ** 2 < 2;
      ctx.fillStyle = crater ? PAL.o : PAL.y;
      ctx.fillRect(mx + x, my + y, 1, 1);
    }
  }
}

// LEARN 7: Parallax — layers further away scroll slower than the foreground.
function drawRidge(factor, baseY, color, heightFn) {
  ctx.fillStyle = color;
  const offset = scroll * factor;
  for (let x = -8; x < W + 8; x++) {
    const top = Math.floor(baseY - heightFn(x + offset));
    ctx.fillRect(x, top, 1, H - top);
  }
}

function drawPlatforms() {
  for (const pl of platforms) {
    const x0 = Math.round(pl.x - camX);
    if (x0 > W + 8 || x0 + pl.w < -8) continue;

    // Dirt body
    ctx.fillStyle = PAL.m;
    ctx.fillRect(x0, pl.y, pl.w, H - pl.y + 8);
    // Speckles (deterministic per world position, so they don't flicker)
    ctx.fillStyle = PAL.n;
    for (let i = 2; i < pl.w - 2; i += 3) {
      for (let j = 5; j < H - pl.y; j += 4) {
        if (hash(pl.x + i * 7.1 + j * 13.7) > 0.8) ctx.fillRect(x0 + i, pl.y + j, 1, 1);
      }
    }
    // Grass top
    ctx.fillStyle = PAL.g;
    ctx.fillRect(x0, pl.y, pl.w, 3);
    ctx.fillStyle = PAL.L;
    ctx.fillRect(x0, pl.y, pl.w, 1);
    ctx.fillStyle = PAL.G;
    for (let i = 0; i < pl.w; i += 2) {
      if (hash(pl.x + i) > 0.5) ctx.fillRect(x0 + i, pl.y + 3, 1, 1);
    }
    // Dark outline on the sides
    ctx.fillStyle = PAL.k;
    ctx.fillRect(x0 - 1, pl.y, 1, H - pl.y + 8);
    ctx.fillRect(x0 + pl.w, pl.y, 1, H - pl.y + 8);

    for (const sx of pl.spikes) ctx.drawImage(SPR.spike, x0 + sx, pl.y - 4);
  }
}

function drawPlayer() {
  const p = player;
  let sprite;
  if (state !== 'play' || p.grounded) sprite = Math.floor(p.anim) % 2 ? SPR.run2 : SPR.run1;
  else sprite = SPR.jump;

  // Squash & stretch, anchored at the feet so the player doesn't float.
  const w = Math.round(PW * p.sx);
  const h = Math.round(PH * p.sy);
  ctx.drawImage(sprite, Math.round(PLAYER_X + PW / 2 - w / 2), Math.round(p.y + PH - h), w, h);
}

function drawParticles() {
  for (const p of particles) {
    ctx.fillStyle = p.color;
    const s = p.life < p.max / 3 ? 1 : p.size; // shrink as they fade
    ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), s, s);
  }
}

function drawUI() {
  const blink = Math.floor(tick / 30) % 2 === 0;

  if (state === 'title') {
    drawText('PIXEL RUNNER', W / 2, 26, PAL.y, 2, 'center');
    drawText('PRESS TO JUMP - HOLD TO JUMP HIGHER', W / 2, 46, PAL.l, 1, 'center');
    if (blink) drawText('SPACE / CLICK / TAP TO START', W / 2, 56, PAL.w, 1, 'center');
    if (best > 0) drawText('BEST ' + best, W / 2, 98, PAL.o, 1, 'center');
    return;
  }

  drawText(String(score), W - 4, 4, PAL.w, 1, 'right');
  drawText('HI ' + best, W - 4, 11, PAL.n, 1, 'right');

  if (state === 'dead') {
    drawText('OUCH!', W / 2, 24, PAL.o, 2, 'center');
    drawText('SCORE ' + score, W / 2, 42, PAL.w, 1, 'center');
    if (newBest) { if (blink) drawText('NEW BEST!', W / 2, 50, PAL.y, 1, 'center'); }
    else drawText('BEST ' + best, W / 2, 50, PAL.l, 1, 'center');
    if (deadTimer > 30 && blink) drawText('PRESS TO RETRY', W / 2, 62, PAL.w, 1, 'center');
  }
}

function render() {
  ctx.save();
  // LEARN 7: Screen shake = random integer offset of the whole scene.
  if (shake > 0) {
    ctx.translate(Math.round(rand(-shake, shake)), Math.round(rand(-shake, shake)));
  }

  drawSky();
  drawRidge(0.15, 70, PAL.k,(x) => 14 + 8 * Math.sin(x * 0.021) + 5 * Math.sin(x * 0.053 + 1) + 2 * Math.sin(x * 0.13));
  drawRidge(0.4, 88, PAL.G, (x) => 10 + 6 * Math.sin(x * 0.035 + 2) + 3 * Math.sin(x * 0.09));
  drawPlatforms();
  if (state !== 'dead') drawPlayer();
  drawParticles();

  ctx.restore();

  if (flash > 0) {
    ctx.fillStyle = PAL.w;
    ctx.globalAlpha = flash / 4;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  drawUI();
}

// ---------------------------------------------------------------------------
// LEARN 1: The game loop with a FIXED TIMESTEP.
// requestAnimationFrame fires at the monitor's refresh rate (60Hz, 120Hz...).
// If we moved things "per frame", the game would run 2x faster on a 120Hz
// screen. Instead we bank elapsed time and run update() in fixed 1/60 s steps,
// so physics behave identically on every machine.
// ---------------------------------------------------------------------------
const STEP = 1000 / 60;
let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  accumulator += Math.min(100, now - lastTime); // cap to avoid a "spiral of death" after a tab switch
  lastTime = now;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (hitstop > 0) hitstop--; // LEARN 7: hit-stop freezes the simulation briefly
    else update();
  }
  render();
  requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
