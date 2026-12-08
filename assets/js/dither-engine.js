// Tie Dither engine. No dependencies. Works in any browser canvas.
//
//   import { renderDither, DEFAULTS } from './dither-engine.js'
//   renderDither(canvas, { ...DEFAULTS, seed: 4821, style: 'ribbon' }, { width: 1600, height: 900 })
//
// A layout is fully described by its config object, so a saved config (or the
// id shown in the generator) always reproduces the same background at any size.
//
// Look matched to the TIM / Terminal v4 login dither: blue-noise threshold,
// one-pixel dots, coverage capped so tone never fuses into a solid, extra tone
// carried as ink brightness, ground #0B0C0B and brand green #96ED73.

const TAU = Math.PI * 2;

// Two brand inks on the app's near-black. 'noir' keeps its key so layouts saved under that name stay silver;
// a layout saved with any other old palette falls back to green.
export const PALETTES = {
  signal: { name: 'Green', bg: '#0B0C0B', a: '#96ED73', b: '#CFFFB5', gain: 1 },
  noir: { name: 'Silver', bg: '#0B0C0B', a: '#E6E9E7', b: '#A3AAA6', gain: 1 },
};

export const STYLES = ['loop', 'ribbon', 'veil', 'tangle', 'mix'];
export const FOCI = ['any', 'center', 'left', 'right', 'top', 'bottom', 'corner'];
export const MODES = ['blue', 'stipple', 'ordered'];

export const DEFAULTS = {
  v: 1,
  seed: 4821,
  style: 'mix', // which family of shapes
  layers: 3, // how many overlapping shapes
  scale: 1, // overall shape size
  focus: 'any', // where the shapes gather, leaving the rest clear for content
  mode: 'blue', // threshold pattern
  dot: 1, // dot pitch in px at a 1600x900 reference; scales with output size
  density: 1, // how much tone the shapes carry
  contrast: 1.25, // >1 pushes tone to the fold edges
  cover: 0.5, // most of a cell row that may be inked (the login uses 0.5)
  bright: 2, // ink brightness
  grain: 0, // faint dots everywhere
  jitter: 0.6, // position wobble (only visible when dot >= 2)
  haze: 0.1, // soft glow under the dots
  palette: 'signal',
  grad: 'none', // gradient laid over the dots: none | linear | edges | centre
  gradAngle: 90, // linear: the direction the dots fade towards, in degrees (90 = down)
  gradAmt: 0.85, // how fully the dots fade out at the far end
  gradReach: 0.7, // how much of the frame the fade covers
  gradX: 0.5, gradY: 0.5, // where the fade is centred, as a fraction of the frame
  glowX: 1, glowY: 0, // where the glow comes from (top right by default)
  glowInk: 'noir', // which ink the glow is tinted with: 'signal' (green) or 'noir' (silver)
  glow: 0, // soft light in the ink colour, from the side opposite the fade
  // hand-drawn bands: { p: [x0, y0, x1, y1, ...] as fractions of width/height, w: width, tw: twists, tube: 0|1, c: 0|1 }
  strokes: [],
};

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sstep = (a, b, x) => {
  let t = (x - a) / (b - a);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
};

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Short stable id for a config, for naming files and referencing in docs.
export function configId(cfgIn) {
  const cfg = { ...DEFAULTS, ...cfgIn };
  const { seed, style, ...rest } = cfg;
  const edited = Array.isArray(cfg.shapes);
  const src = edited ? cfg : rest;
  const s = JSON.stringify(Object.keys(src).sort().map((k) => [k, src[k]]), (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v));
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  if (edited) return `TD-${(h >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6)}`;
  const tail = ((h >>> 0) % 46656).toString(36).toUpperCase().padStart(3, '0');
  return `TD-${style.slice(0, 3).toUpperCase()}-${(seed >>> 0).toString(36).toUpperCase()}-${tail}`;
}

// ---- blue noise -----------------------------------------------------------
// 128x128 threshold tile built once by progressive minimum-energy placement.
// Pass opts.blueNoise (Uint8Array of 16384 values) to use your own tile.
const BN = 128;
let bnTile = null;
// The mask is a void-and-cluster blue-noise tile (Ulichney 1993), built offline: 128 x 128 ranks, 0-255.
// A dot is on where the cell's tone is above the mask value, the same rule a shader blue-noise pass uses.
const VC_MASK = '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';
function blueNoise() {
  if (bnTile) return bnTile;
  const bin = atob(VC_MASK);
  bnTile = new Float32Array(BN * BN);
  for (let i = 0; i < bnTile.length; i++) bnTile[i] = (bin.charCodeAt(i) + 0.5) / 256;
  return bnTile;
}

const BAYER8 = (() => {
  const m = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  return m.map((v) => (v + 0.5) / 64);
})();

// ---- layout ---------------------------------------------------------------
// Each layer is a cloth band wrapped around a wobbly closed loop in 3D. Open
// bands read as ribbons and veils, closed ones as tubes and loops. Sizes are in
// units of sqrt(width*height)/2 so a seed holds its composition at any format.
export function buildLayers(cfgIn) {
  const cfg = { ...DEFAULTS, ...cfgIn };
  const R = mulberry32((Math.imul(cfg.seed >>> 0, 2654435761) ^ 0x9e3779b9) >>> 0);
  const rr = (a, b) => a + (b - a) * R();
  const pick = (a) => a[Math.floor(R() * a.length)];
  const kinds = {
    loop: ['loop'],
    ribbon: ['ribbon'],
    veil: ['veil'],
    thread: ['thread'],
    tangle: ['loop', 'ribbon', 'thread', 'thread'],
    mix: ['loop', 'ribbon', 'veil', 'ribbon'],
  }[cfg.style] || ['loop'];
  const out = [];
  for (let i = 0; i < cfg.layers; i++) {
    const kind = pick(kinds);
    let rad, harm, tube, arc, twist;
    if (kind === 'loop') {
      rad = rr(0.8, 1.4); harm = rr(0.04, 0.14); tube = rad * rr(0.26, 0.45); arc = TAU; twist = pick([0, 0, 0.5]);
    } else if (kind === 'ribbon') {
      rad = rr(0.9, 1.6); harm = rr(0.06, 0.2); tube = rad * rr(0.28, 0.5); arc = Math.PI * rr(0.4, 0.85); twist = pick([0.5, 0.5, 1]);
    } else if (kind === 'veil') {
      rad = rr(1.6, 2.8); harm = rr(0.04, 0.16); tube = rad * rr(0.3, 0.5); arc = Math.PI * rr(0.5, 1); twist = 0.5;
    } else {
      rad = rr(0.9, 1.6); harm = rr(0.1, 0.24); tube = rad * rr(0.08, 0.16); arc = TAU; twist = pick([0, 1]);
    }
    if (cfg.style === 'tangle') { rad *= 0.9; tube *= 0.9; }
    rad *= cfg.scale; tube *= cfg.scale;
    const H = [2, 3].map((k) => ({
      k,
      a: [rr(-1, 1), rr(-1, 1), rr(-1, 1)].map((v) => (v * harm * rad) / (k - 0.5)),
      b: [rr(-1, 1), rr(-1, 1), rr(-1, 1)].map((v) => (v * harm * rad) / (k - 0.5)),
    }));
    const F = {
      center: [0, 0, 0.35], left: [-0.8, 0, 0.4], right: [0.8, 0, 0.4], top: [0, -0.8, 0.4], bottom: [0, 0.8, 0.4], any: [0, 0, 0.7],
      corner: [pick([-1, 1]) * 0.9, pick([-1, 1]) * 0.9, 0.35],
    };
    const f = F[cfg.focus] || F.any;
    const cx = f[0] + rr(-1, 1) * f[2];
    const cy = f[1] + rr(-1, 1) * f[2];
    // veils sit mostly off the page so only a fold sweeps across it
    const th = Math.abs(cx) + Math.abs(cy) > 0.3 ? Math.atan2(cy, cx) : rr(0, TAU);
    const push = kind === 'veil' ? rad * rr(0.55, 0.9) : 0;
    out.push({
      kind, rad, tube, arc, twist, H, cx, cy,
      pushX: Math.cos(th) * push, pushY: Math.sin(th) * push,
      rx: rr(0.5, 1.35) * pick([-1, 1]), ry: rr(-0.9, 0.9), rz: rr(0, TAU),
      sqA: 1, sqB: rr(0.55, 1),
      mAmp: rr(0, 0.18), mK: pick([1, 1, 2]), mPh: rr(0, TAU),
      alongK: pick([1, 1, 2]), alongPh: rr(0, TAU),
      v0: rr(0, TAU), twPh: rr(0, TAU), ripPh: rr(0, TAU),
      gain: i === 0 ? 1 : rr(0.55, 1), slot: i === 0 ? 0 : R() < 0.5 ? 0 : 1,
      sway: rr(0.6, 1.4) * pick([-1, 1]),
    });
  }
  return out;
}

// ---- shapes ---------------------------------------------------------------
// A layout can carry an explicit `shapes` array (what the generator's editor
// saves). Each entry is either a generated band (the objects buildLayers makes)
// or a hand-drawn one: { kind: 'stroke', p: [x0, y0, ...] as fractions of
// width/height, tube, twist, arc, slot, gain, seed, ox, oy, sc, rot }.
// Without `shapes`, the layout is derived from seed/style/layers as before.
const LAYER_DEF = { rad: 1, tube: 0.3, arc: TAU, twist: 0, cx: 0, cy: 0, pushX: 0, pushY: 0, rx: 0.9, ry: 0, rz: 0, sqA: 1, sqB: 0.8, mAmp: 0.1, mK: 1, mPh: 0, alongK: 1, alongPh: 0, v0: 0, twPh: 0, ripPh: 0, gain: 1, slot: 0, sway: 1, scatter: 0, scatDir: 0, fx: 0, fy: 0 };
const STROKE_DEF = { tube: 0.3, arc: Math.PI * 0.75, twist: 1, slot: 0, gain: 2, seed: 1, ox: 0, oy: 0, sc: 1, rot: 0, scatter: 0, scatDir: 0, fx: 0, fy: 0 };
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function cleanWarps(w) {
  if (!Array.isArray(w)) return [];
  return w.slice(-40).filter((v) => v && typeof v === 'object').map((v) => ({ x: num(v.x, 0.5), y: num(v.y, 0.5), dx: num(v.dx, 0), dy: num(v.dy, 0), r: Math.max(0.02, num(v.r, 0.3)) }));
}

// Brush marks painted on a shape: k 1 = density (v above 0 adds dots, below 0 thins them), k 2 = disperse (v = how much).
function cleanMarks(m) {
  if (!Array.isArray(m)) return [];
  return m.slice(-60).filter((v) => v && typeof v === 'object').map((v) => ({ x: num(v.x, 0.5), y: num(v.y, 0.5), r: Math.max(0.02, num(v.r, 0.3)), k: v.k === 2 ? 2 : 1, v: Math.max(-1, Math.min(2, num(v.v, 0.5))) }));
}

// Push points through a shape's warps (each one drags the cloth near x,y by dx,dy).
function warpPts(pts, warps, W, H) {
  if (!warps || !warps.length) return pts;
  const unit = Math.sqrt(W * H) / 2;
  for (const w of warps) {
    const k = 1 / (w.r * unit) ** 2;
    for (const p of pts) {
      const ax = p.x - w.x * W, ay = p.y - w.y * H, t = 1 - (ax * ax + ay * ay) * k;
      if (t > 0) { p.x += w.dx * W * t * t; p.y += w.dy * H * t * t; }
    }
  }
  return pts;
}

// Move a shape by a fraction of the surface width/height; its warps travel with it.
// Centre of a shape in pixels on a W x H surface.
export function shapeCentre(s, W, H) {
  if (s.kind === 'stroke') {
    let mx = 0, my = 0; const n = s.p.length / 2;
    for (let i = 0; i + 1 < s.p.length; i += 2) { mx += s.p[i]; my += s.p[i + 1]; }
    return [(mx / n + (s.ox || 0)) * W, (my / n + (s.oy || 0)) * H];
  }
  const unit = Math.sqrt(W * H) / 2;
  return [W / 2 + (s.cx * W) / 2 + s.pushX * unit, H / 2 + (s.cy * H) / 2 + s.pushY * unit];
}

// Spin a shape in the picture plane by `a` radians (clockwise on screen) about its centre; warps turn with it.
export function rotateShape(shape, a, W, H) {
  const s = JSON.parse(JSON.stringify(shape));
  const [cx, cy] = shapeCentre(s, W, H), c = Math.cos(a), sn = Math.sin(a);
  const inner = !!s.fx !== !!s.fy ? -a : a; // a mirrored shape turns the other way underneath
  if (s.kind === 'stroke') s.rot = (s.rot || 0) + inner; else s.rz = (s.rz || 0) + inner;
  for (const w of s.warps || []) {
    const x = w.x * W - cx, y = w.y * H - cy, dx = w.dx * W, dy = w.dy * H;
    w.x = (cx + x * c - y * sn) / W; w.y = (cy + x * sn + y * c) / H;
    w.dx = (dx * c - dy * sn) / W; w.dy = (dx * sn + dy * c) / H;
  }
  for (const k of s.marks || []) { const x = k.x * W - cx, y = k.y * H - cy; k.x = (cx + x * c - y * sn) / W; k.y = (cy + x * sn + y * c) / H; }
  if (s.scatter) s.scatDir = (s.scatDir || 0) + a;
  return s;
}

// Mirror a shape about its own centre: axis 'x' flips it left-to-right, 'y' top-to-bottom. Warps flip with it.
export function flipShape(shape, axis, W, H) {
  const s = JSON.parse(JSON.stringify(shape));
  const [cx, cy] = shapeCentre(s, W, H), h = axis !== 'y';
  if (h) s.fx = s.fx ? 0 : 1; else s.fy = s.fy ? 0 : 1;
  for (const w of s.warps || []) {
    if (h) { w.x = (2 * cx) / W - w.x; w.dx = -w.dx; } else { w.y = (2 * cy) / H - w.y; w.dy = -w.dy; }
  }
  for (const k of s.marks || []) { if (h) k.x = (2 * cx) / W - k.x; else k.y = (2 * cy) / H - k.y; }
  if (s.scatter) s.scatDir = h ? Math.PI - (s.scatDir || 0) : -(s.scatDir || 0);
  return s;
}

export function moveShape(shape, fx, fy) {
  const s = JSON.parse(JSON.stringify(shape));
  if (s.kind === 'stroke') { s.ox += fx; s.oy += fy; } else { s.cx += fx * 2; s.cy += fy * 2; }
  for (const w of s.warps || []) { w.x += fx; w.y += fy; }
  for (const k of s.marks || []) { k.x += fx; k.y += fy; }
  return s;
}

export function cleanShapes(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list.slice(0, 16)) {
    if (!s || typeof s !== 'object') continue;
    if (s.kind === 'stroke') {
      if (!Array.isArray(s.p) || s.p.length < 4) continue;
      const o = { kind: 'stroke', p: s.p.slice(0, 400).map((v) => num(v, 0)) };
      for (const k in STROKE_DEF) o[k] = num(s[k], STROKE_DEF[k]);
      o.warps = cleanWarps(s.warps);
      o.marks = cleanMarks(s.marks);
      out.push(o);
    } else {
      const o = { kind: ['loop', 'ribbon', 'veil', 'thread'].includes(s.kind) ? s.kind : 'loop' };
      for (const k in LAYER_DEF) o[k] = num(s[k], LAYER_DEF[k]);
      o.H = (Array.isArray(s.H) ? s.H : []).slice(0, 4).filter((h) => h && Array.isArray(h.a) && Array.isArray(h.b)).map((h) => ({ k: num(h.k, 2), a: [0, 1, 2].map((i) => num(h.a[i], 0)), b: [0, 1, 2].map((i) => num(h.b[i], 0)) }));
      o.warps = cleanWarps(s.warps);
      o.marks = cleanMarks(s.marks);
      out.push(o);
    }
  }
  return out;
}

// Explicit shapes for any config (derives them from the seed when absent).
export function bakeShapes(cfgIn) {
  const c = { ...DEFAULTS, ...cfgIn };
  if (Array.isArray(c.shapes)) return cleanShapes(c.shapes);
  const out = buildLayers(c);
  (Array.isArray(c.strokes) ? c.strokes : []).forEach((s, i) => {
    if (s && Array.isArray(s.p)) out.push({ kind: 'stroke', p: s.p, tube: +s.w || 0.3, twist: +s.tw || 0, arc: s.tube ? TAU : Math.PI * 0.75, slot: s.c ? 1 : 0, gain: 2, seed: c.seed * 31 + i * 977 + 5 });
  });
  return cleanShapes(out);
}

// One new shape of a kind ('loop' | 'ribbon' | 'veil' | 'thread'), centred.
export function makeShape(kind, seed) {
  const L = buildLayers({ ...DEFAULTS, seed, style: kind, layers: 1, focus: 'center', scale: kind === 'veil' ? 0.8 : 0.75 })[0];
  L.cx = 0; L.cy = 0;
  return L;
}

// Same shape with a fresh wobble: new bends, pinches and a nudged tilt.
export function distortShape(shape, seed) {
  const s = JSON.parse(JSON.stringify(shape));
  const R = mulberry32(seed >>> 0);
  const rr = (a, b) => a + (b - a) * R();
  if (s.kind === 'stroke') { s.seed = seed; s.twist = Math.max(0, (s.twist || 0) + (R() < 0.5 ? -0.5 : 0.5)); return s; }
  const hr = { loop: [0.05, 0.18], ribbon: [0.08, 0.26], veil: [0.05, 0.2], thread: [0.1, 0.28] }[s.kind] || [0.1, 0.3];
  const harm = rr(hr[0], hr[1]);
  s.H = [2, 3].map((k) => ({ k, a: [0, 0, 0].map(() => (rr(-1, 1) * harm * s.rad) / (k - 0.5)), b: [0, 0, 0].map(() => (rr(-1, 1) * harm * s.rad) / (k - 0.5)) }));
  s.sqB = rr(0.55, 1); s.mAmp = rr(0, 0.2); s.mK = 1 + Math.floor(R() * 2); s.mPh = rr(0, TAU);
  s.alongPh = rr(0, TAU); s.v0 = rr(0, TAU); s.twPh = rr(0, TAU); s.ripPh = rr(0, TAU);
  s.rx += rr(-0.2, 0.2); s.ry += rr(-0.2, 0.2);
  return s;
}

// A sibling layout: same shapes, each bent, shifted, resized and turned a little.
// amount 0-1 sets how far it strays from the original.
export function varyShapes(shapes, seed, amount = 0.6) {
  const R = mulberry32((seed >>> 0) ^ 0x51ed270b);
  const rr = (a, b) => a + (b - a) * R();
  return cleanShapes(shapes).map((sh) => {
    let s = R() < 0.35 + amount * 0.5 ? distortShape(sh, Math.floor(R() * 1e9)) : JSON.parse(JSON.stringify(sh));
    s = scaleShape(s, Math.exp(rr(-0.3, 0.3) * amount));
    s.tube *= Math.exp(rr(-0.3, 0.3) * amount);
    s.gain = Math.min(3, Math.max(0.4, s.gain * Math.exp(rr(-0.25, 0.25) * amount)));
    s = moveShape(s, rr(-0.22, 0.22) * amount, rr(-0.22, 0.22) * amount);
    if (s.kind === 'stroke') { s.rot += rr(-0.5, 0.5) * amount; }
    else { s.rz += rr(-0.9, 0.9) * amount; s.rx += rr(-0.3, 0.3) * amount; s.ry += rr(-0.3, 0.3) * amount; }
    return s;
  });
}

export function scaleShape(shape, f) {
  const s = JSON.parse(JSON.stringify(shape));
  s.tube *= f;
  if ((s.warps && s.warps.length) || (s.marks && s.marks.length)) {
    let mx = 0.5 + (s.cx || 0) / 2, my = 0.5 + (s.cy || 0) / 2;
    if (s.kind === 'stroke') { mx = 0; my = 0; for (let i = 0; i + 1 < s.p.length; i += 2) { mx += s.p[i]; my += s.p[i + 1]; } mx = mx / (s.p.length / 2) + s.ox; my = my / (s.p.length / 2) + s.oy; }
    for (const w of s.warps || []) { w.x = mx + (w.x - mx) * f; w.y = my + (w.y - my) * f; w.dx *= f; w.dy *= f; w.r *= f; }
    for (const k of s.marks || []) { k.x = mx + (k.x - mx) * f; k.y = my + (k.y - my) * f; k.r *= f; }
  }
  if (s.kind === 'stroke') { s.sc = (s.sc || 1) * f; return s; }
  s.rad *= f; s.pushX *= f; s.pushY *= f;
  for (const h of s.H) { h.a = h.a.map((v) => v * f); h.b = h.b.map((v) => v * f); }
  return s;
}

function strokePts(s, W, H) {
  const pts = [];
  let mx = 0, my = 0;
  for (let i = 0; i + 1 < s.p.length; i += 2) { pts.push([s.p[i] * W, s.p[i + 1] * H]); mx += s.p[i] * W; my += s.p[i + 1] * H; }
  mx /= pts.length; my /= pts.length;
  const sc = s.sc || 1, c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
  const ox = (s.ox || 0) * W, oy = (s.oy || 0) * H;
  const mfx = s.fx ? -1 : 1, mfy = s.fy ? -1 : 1;
  return pts.map(([x, y]) => { const dx = (x - mx) * sc, dy = (y - my) * sc; return [mx + (dx * c - dy * sn) * mfx + ox, my + (dx * sn + dy * c) * mfy + oy]; });
}

// Centre line of a shape in pixels for a W x H surface: [{x, y, r}], r = band radius.
// Used by the editor for hit-testing and the selection outline.
export function shapeSpine(shape, W, H, n = 96) {
  const unit = Math.sqrt(W * H) / 2;
  const r = shape.tube * unit;
  if (shape.kind === 'stroke') return warpPts(strokePts(shape, W, H).map(([x, y]) => ({ x, y, r })), shape.warps, W, H);
  const m = rotMat(shape.rx, shape.ry, shape.rz);
  const ox = W / 2 + (shape.cx * W) / 2 + shape.pushX * unit, oy = H / 2 + (shape.cy * H) / 2 + shape.pushY * unit;
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = (i / n) * TAU;
    let x = shape.rad * Math.cos(u), y = shape.rad * Math.sin(u), z = 0;
    for (const h of shape.H) { const c = Math.cos(h.k * u), s = Math.sin(h.k * u); x += h.a[0] * c + h.b[0] * s; y += h.a[1] * c + h.b[1] * s; z += h.a[2] * c + h.b[2] * s; }
    out.push({ x: ox + (m[0] * x + m[1] * y + m[2] * z) * unit * (shape.fx ? -1 : 1), y: oy + (m[3] * x + m[4] * y + m[5] * z) * unit * (shape.fy ? -1 : 1), r });
  }
  return warpPts(out, shape.warps, W, H);
}

// A drawn stroke as a band that follows the drawn line.
function strokeLayer(s, cols, rows, unitC) {
  const R = mulberry32(s.seed >>> 0);
  const rr = (a, b) => a + (b - a) * R();
  let pts = strokePts(s, cols, rows).map(([x, y]) => [x / unitC, y / unitC]);
  for (let pass = 0; pass < 3; pass++) {
    const q = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(pts[pts.length - 1]);
    pts = q;
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  if (!(len > 0)) return null;
  const n = Math.max(8, Math.min(6000, Math.ceil((len * unitC) / 2)));
  const x = new Float32Array(n), y = new Float32Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / (n - 1)) * len;
    while (j < pts.length - 2 && cum[j + 1] < d) j++;
    const f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1);
    x[i] = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f;
    y[i] = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
  }
  const tube = Math.max(0.01, s.tube);
  return {
    kind: 'stroke', warps: s.warps, marks: s.marks, scatter: s.scatter, scatDir: s.scatDir, path: { x, y, n }, rad: len / TAU, tube, arc: s.arc, twist: s.twist, H: [],
    cx: 0, cy: 0, pushX: 0, pushY: 0, rx: 0, ry: 0, rz: 0, sqA: 1, sqB: rr(0.6, 1),
    mAmp: rr(0, 0.12), mK: 1 + Math.floor(R() * 2), mPh: rr(0, TAU), alongK: 1, alongPh: rr(0, TAU),
    v0: rr(0, TAU), twPh: rr(0, TAU), ripPh: rr(0, TAU), gain: s.gain, slot: s.slot ? 1 : 0, sway: R() < 0.5 ? -1 : 1,
    zAmp: tube * rr(0.2, 0.6), zK: 1 + Math.floor(R() * 2), zPh: rr(0, TAU),
  };
}

const ID3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function rotMat(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // Rz * Rx * Ry
  const a = [cy, 0, sy, sx * sy, cx, -sx * cy, -cx * sy, sx, cx * cy];
  return [
    cz * a[0] - sz * a[3], cz * a[1] - sz * a[4], cz * a[2] - sz * a[5],
    sz * a[0] + cz * a[3], sz * a[1] + cz * a[4], sz * a[2] + cz * a[5],
    a[6], a[7], a[8],
  ];
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ---- render ---------------------------------------------------------------
// opts: width, height (output pixels; default canvas size)
//       time (seconds, for slow drift), quality (0.2-1, sample budget)
//       pitch (force dot pitch in output px), transparent (no ground fill)
//       blueNoise (Uint8Array 128*128 threshold tile)
function* ditherSteps(canvas, cfgIn, opts = {}) {
  const cfg = { ...DEFAULTS, ...cfgIn };
  const W = Math.max(1, (opts.width || canvas.width) | 0);
  const H = Math.max(1, (opts.height || canvas.height) | 0);
  const time = opts.time || 0;
  const quality = opts.quality || 1;
  const pal = PALETTES[cfg.palette] || PALETTES.signal;
  // whole-pixel pitch: a fractional pitch leaves an empty row and column every few cells, which shows as grid lines
  const pitch = Math.max(1, Math.round(opts.pitch || (cfg.dot * Math.sqrt(W * H)) / 1200));
  const cols = Math.ceil(W / pitch);
  const rows = Math.ceil(H / pitch);
  const acc = new Float32Array(cols * rows);
  const accB = new Float32Array(cols * rows);
  const unitC = Math.sqrt(W * H) / 2 / pitch;
  const layers = bakeShapes(cfg).map((s) => (s.kind === 'stroke' ? strokeLayer(s, cols, rows, unitC) : s)).filter(Boolean);

  let rs = ((cfg.seed >>> 0) ^ 0xa5a5a5a5) | 1;
  const rnd = () => {
    rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
    return (rs >>> 0) / 4294967296;
  };

  let lx = -0.5, ly = -0.6, lz = 0.6;
  const ll = Math.hypot(lx, ly, lz);
  lx /= ll; ly /= ll; lz /= ll;
  const budget = 5e6 * quality;
  // distance between samples in cells: lower quality spreads fewer samples, each jittered wider, so the
  // picture gets grainier but keeps its brightness and shows no stripes
  const step = 0.85 / Math.sqrt(Math.min(1, quality));
  const jit = Math.max(1, step);

  for (const L of layers) {
    const m = L.path ? ID3 : rotMat(L.rx + 0.14 * Math.sin(time * 0.05 * L.sway), L.ry + 0.3 * Math.sin(time * 0.031 * L.sway), L.rz + time * 0.012 * L.sway);
    const ox = L.path ? 0 : cols / 2 + (L.cx * cols) / 2 + L.pushX * unitC;
    const oy = L.path ? 0 : rows / 2 + (L.cy * rows) / 2 + L.pushY * unitC;
    const lenC = TAU * L.rad * 1.15 * unitC;
    const circC = L.tube * L.arc * unitC;
    let U = Math.ceil(lenC / step);
    let V = Math.ceil(circC / step);
    if (U * V > budget) {
      const f = Math.sqrt(budget / (U * V));
      U = Math.ceil(U * f); V = Math.ceil(V * f);
    }
    const open = L.arc < TAU - 0.01;
    const target = L.slot ? accB : null;
    const zNorm = 1 / ((L.path ? 2.4 * L.tube : 2.6 * (L.rad + L.tube)) * unitC);
    const spinT = time * 0.05 * L.sway;
    const WP = (L.warps || []).map((w) => [w.x * cols, w.y * rows, w.dx * cols, w.dy * rows, 1 / (w.r * unitC) ** 2, w.r * unitC]);
    const nW = WP.length;
    const MK = (L.marks || []).map((k) => [k.x * cols, k.y * rows, 1 / (k.r * unitC) ** 2, k.k, k.v, k.r * unitC]);
    const nM = MK.length;
    // warps and brush marks are local, so each row of samples only tests the ones near it
    const nearW = new Array(nW), nearM = new Array(nM);
    let mReach = 0;
    for (const k of MK) if (k[3] === 2) mReach = Math.max(mReach, k[5] * 1.7);
    const flX = !L.path && L.fx, flY = !L.path && L.fy;
    // disperse: the cloth breaks up into drifting dots, more and more towards one side of the frame
    const scat = Math.max(0, Math.min(1, L.scatter || 0));
    const sdx = Math.cos(L.scatDir || 0), sdy = Math.sin(L.scatDir || 0), sNorm = 1 / (Math.abs(sdx) + Math.abs(sdy));
    const scatD = scat * unitC * 1.4, scatFrom = 1 - scat * 1.3;
    let reach = 0;
    for (const w of WP) reach += Math.hypot(w[2], w[3]);
    for (let iu = 0; iu < U; iu++) {
      if ((iu & 31) === 31) yield; // a pause point for renderDitherSliced; the canvas is untouched until the end
      const u = ((iu + rnd()) / U) * TAU;
      const cu = Math.cos(u), su = Math.sin(u);
      let x = L.rad * cu, y = L.rad * su, z = 0;
      let dx = -L.rad * su, dy = L.rad * cu, dz = 0;
      for (const h of L.H) {
        const c = Math.cos(h.k * u), s = Math.sin(h.k * u);
        x += h.a[0] * c + h.b[0] * s; y += h.a[1] * c + h.b[1] * s; z += h.a[2] * c + h.b[2] * s;
        dx += h.k * (h.b[0] * c - h.a[0] * s); dy += h.k * (h.b[1] * c - h.a[1] * s); dz += h.k * (h.b[2] * c - h.a[2] * s);
      }
      if (L.path) {
        const P = L.path;
        const f = (u / TAU) * (P.n - 1);
        const i0 = Math.min(P.n - 2, f | 0);
        const fr = f - i0;
        x = P.x[i0] + (P.x[i0 + 1] - P.x[i0]) * fr;
        y = P.y[i0] + (P.y[i0 + 1] - P.y[i0]) * fr;
        z = L.zAmp * Math.sin(L.zK * u + L.zPh);
        const a = Math.max(0, i0 - 2), b = Math.min(P.n - 1, i0 + 3);
        dx = ((P.x[b] - P.x[a]) / (b - a)) * ((P.n - 1) / TAU);
        dy = ((P.y[b] - P.y[a]) / (b - a)) * ((P.n - 1) / TAU);
        dz = L.zAmp * L.zK * Math.cos(L.zK * u + L.zPh);
      }
      const speed = Math.hypot(dx, dy, dz) || 1e-6;
      const tx = dx / speed, ty = dy / speed, tz = dz / speed;
      const nl = Math.hypot(tx, ty) || 1e-6;
      const nx = ty / nl, ny = -tx / nl;
      const bx = -tz * ny, by = tz * nx, bz = tx * ny - ty * nx;
      const pvx = m[0] * x + m[1] * y + m[2] * z, pvy = m[3] * x + m[4] * y + m[5] * z, pvz = m[6] * x + m[7] * y + m[8] * z;
      const nvx = m[0] * nx + m[1] * ny, nvy = m[3] * nx + m[4] * ny, nvz = m[6] * nx + m[7] * ny;
      const bvx = m[0] * bx + m[1] * by + m[2] * bz, bvy = m[3] * bx + m[4] * by + m[5] * bz, bvz = m[6] * bx + m[7] * by + m[8] * bz;
      const rad = L.tube * (1 + L.mAmp * Math.sin(L.mK * u + L.mPh)) * unitC * (L.path ? 0.6 + 0.4 * sstep(0, 0.2, u / TAU) * sstep(1, 0.8, u / TAU) : 1);
      // a drawn band has loose ends: they thin out into scattered dots instead of stopping at a hard tip
      const endFade = L.path ? sstep(0, 0.16, u / TAU) * sstep(1, 0.84, u / TAU) : 1;
      const px = ox + pvx * unitC, py = oy + pvy * unitC;
      const ext = rad + 2 + reach + scatD;
      const qx = flX ? 2 * ox - px : px, qy = flY ? 2 * oy - py : py;
      if (qx < -ext || qx > cols + ext || qy < -ext || qy > rows + ext) continue;
      let aW = 0, aM = 0;
      for (let wi = 0; wi < nW; wi++) { const w = WP[wi], ax = qx - w[0], ay = qy - w[1], lim = w[5] + ext; if (ax * ax + ay * ay < lim * lim) nearW[aW++] = w; }
      for (let mi = 0; mi < nM; mi++) { const k = MK[mi], ax = qx - k[0], ay = qy - k[1], lim = k[5] + ext + mReach; if (ax * ax + ay * ay < lim * lim) nearM[aM++] = k; }
      const tw = L.twist * u + L.twPh + spinT;
      const alongW = 0.45 + 0.55 * sstep(0.1, 0.9, 0.5 + 0.5 * Math.sin(L.alongK * u + L.alongPh));
      const rowW = ((speed * unitC * TAU) / U) * ((rad * L.arc) / V) * L.gain * alongW * endFade;
      const rip = 7 * u + L.ripPh + spinT * 2;
      const pz = pvz * unitC;
      for (let iv = 0; iv < V; iv++) {
        const fv = (iv + rnd()) / V;
        const ang = L.v0 + fv * L.arc + tw;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const ex = L.sqA * ca * rad, ey = L.sqB * sa * rad;
        let X = px + ex * nvx + ey * bvx + (rnd() - 0.5) * jit;
        let Y = py + ex * nvy + ey * bvy + (rnd() - 0.5) * jit;
        if (flX) X = 2 * ox - X;
        if (flY) Y = 2 * oy - Y;
        if (scat > 0) {
          let pr = (0.5 + ((X / cols - 0.5) * sdx + (Y / rows - 0.5) * sdy) * sNorm - scatFrom) * 2;
          if (pr > 0) {
            if (pr > 1) pr = 1;
            if (rnd() < pr) {
              const q = rnd(), along = scatD * q * q * (0.25 + pr), side = scatD * 0.45 * q * (rnd() - 0.5);
              X += sdx * along - sdy * side; Y += sdy * along + sdx * side;
            }
          }
        }
        for (let wi = 0; wi < aW; wi++) {
          const w = nearW[wi], ax = X - w[0], ay = Y - w[1], t = 1 - (ax * ax + ay * ay) * w[4];
          if (t > 0) { X += w[2] * t * t; Y += w[3] * t * t; }
        }
        let dens = 1;
        for (let mi = 0; mi < aM; mi++) {
          const k = nearM[mi], ax = X - k[0], ay = Y - k[1], t = 1 - (ax * ax + ay * ay) * k[2];
          if (t <= 0) continue;
          if (k[3] === 1) dens *= 1 + k[4] * t * t;
          else if (rnd() < k[4] * t) { const a = rnd() * TAU, q = rnd(), d = k[5] * 1.7 * q * q; X += Math.cos(a) * d; Y += Math.sin(a) * d; }
        }
        if (dens <= 0.01) continue;
        if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue;
        const wrap = (ca * nvx + sa * bvx) * lx + (ca * nvy + sa * bvy) * ly + (ca * nvz + sa * bvz) * lz;
        const diff = sstep(0, 1, wrap * 0.5 + 0.5 + 0.16 * Math.sin(rip + fv * L.arc * 4));
        let w = rowW * (0.1 + 0.9 * diff * Math.sqrt(diff));
        const dep = 0.5 + (pz + ex * nvz + ey * bvz) * zNorm;
        w *= 0.4 + 0.6 * (dep < 0 ? 0 : dep > 1 ? 1 : dep);
        if (open) w *= sstep(0, 0.08, fv) * sstep(1, 0.45, fv);
        w *= dens;
        const idx = (Y | 0) * cols + (X | 0);
        acc[idx] += w;
        if (target) target[idx] += w;
      }
    }
  }

  // tone curve
  const k = 0.3 * cfg.density;
  const lum = acc; // reuse the buffer: acc -> luminance, accB -> share of colour B
  for (let i = 0; i < lum.length; i++) {
    const a = acc[i];
    if (a > 0) {
      accB[i] = accB[i] / a;
      let l = 1 - Math.exp(-a * k);
      if (cfg.contrast !== 1) l = Math.pow(l, cfg.contrast);
      lum[i] = l * 1.35 > 1 ? 1 : l * 1.35;
    }
  }

  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!opts.transparent) { ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H); }
  const ca = hexRgb(pal.a), cb = hexRgb(pal.b);

  // haze: a soft low-resolution glow under the dots
  if (cfg.haze > 0) {
    const f = Math.max(1, Math.round(cols / 220));
    const sw = Math.ceil(cols / f), sh = Math.ceil(rows / f);
    let s = new Float32Array(sw * sh);
    for (let j = 0; j < rows; j++) {
      const sj = ((j / f) | 0) * sw;
      for (let i = 0; i < cols; i++) s[sj + ((i / f) | 0)] += lum[j * cols + i];
    }
    for (let pass = 0; pass < 2; pass++) {
      const t = new Float32Array(sw * sh);
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        let v = 0, n = 0;
        for (let d = -2; d <= 2; d++) { const q = pass ? j + d : i + d; if (q >= 0 && q < (pass ? sh : sw)) { v += pass ? s[q * sw + i] : s[j * sw + q]; n++; } }
        t[j * sw + i] = v / n;
      }
      s = t;
    }
    const small = makeCanvas(sw, sh);
    const sc = small.getContext('2d');
    const im = sc.createImageData(sw, sh);
    const inv = 1 / (f * f);
    for (let i = 0; i < sw * sh; i++) {
      const a = Math.min(1, s[i] * inv * cfg.haze * 1.6);
      im.data[i * 4] = ca[0]; im.data[i * 4 + 1] = ca[1]; im.data[i * 4 + 2] = ca[2]; im.data[i * 4 + 3] = a * 255;
    }
    sc.putImageData(im, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, sw * f * pitch, sh * f * pitch);
  }

  // dots
  const tmp = makeCanvas(W, H);
  const tc = tmp.getContext('2d');
  const img = tc.createImageData(W, H);
  const d = img.data;
  const bn = cfg.mode === 'blue' ? opts.blueNoise || blueNoise() : null;
  const bnScale = bn && opts.blueNoise ? 1 / 256 : 1;
  const offX = (cfg.seed * 37) & 127, offY = (cfg.seed * 91) & 127;
  const dotPx = pitch < 2 ? 1 : Math.max(1, Math.round(pitch * 0.75));
  const room = Math.max(0, Math.floor(pitch) - dotPx) * cfg.jitter;
  const base = 0.26 * cfg.bright * pal.gain;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const idx = j * cols + i;
      const l = lum[idx];
      let cov = l < cfg.cover ? l : cfg.cover;
      let quiet = false;
      if (cov < cfg.grain) { cov = cfg.grain; quiet = true; }
      if (cov <= 0) continue;
      let thr;
      if (bn) thr = (bn[(((j + offY) & 127) << 7) + ((i + offX) & 127)] + (bnScale === 1 ? 0 : 0.5)) * bnScale;
      else if (cfg.mode === 'ordered') thr = BAYER8[((j & 7) << 3) + (i & 7)];
      else thr = rnd();
      if (thr >= cov) continue;
      let alpha = base * (0.7 + 0.6 * sstep(0.35, 1, l));
      if (quiet) alpha *= 0.55;
      if (alpha > 1) alpha = 1;
      const c = accB[idx] > 0 && rnd() < accB[idx] ? cb : ca;
      const x0 = Math.floor(i * pitch + (room ? rnd() * room : 0));
      const y0 = Math.floor(j * pitch + (room ? rnd() * room : 0));
      const a8 = (alpha * 255) | 0;
      for (let yy = y0; yy < y0 + dotPx && yy < H; yy++) {
        for (let xx = x0; xx < x0 + dotPx && xx < W; xx++) {
          const p = (yy * W + xx) * 4;
          d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = a8;
        }
      }
    }
  }
  tc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0);

  // gradient over the dots: fades them into the ground so type and logos have a calm place to sit
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ga = (cfg.gradAngle * Math.PI) / 180, gdx = Math.cos(ga), gdy = Math.sin(ga);
  const half = (Math.abs(gdx) * W + Math.abs(gdy) * H) / 2, diag = Math.hypot(W, H) / 2;
  if (cfg.grad && cfg.grad !== 'none' && cfg.gradAmt > 0) {
    const [r, g, b] = opts.transparent ? [0, 0, 0] : hexRgb(pal.bg);
    const amt = cl(cfg.gradAmt, 0, 1), reach = cl(cfg.gradReach, 0.05, 1);
    const gcx = cfg.gradX * W, gcy = cfg.gradY * H, far = Math.hypot(Math.max(gcx, W - gcx), Math.max(gcy, H - gcy));
    let gr, stops;
    if (cfg.grad === 'linear') {
      const off = (cfg.gradX - 0.5) * W * gdx + (cfg.gradY - 0.5) * H * gdy;
      const ex = W / 2 + gdx * (half + off), ey = H / 2 + gdy * (half + off);
      gr = ctx.createLinearGradient(ex - gdx * 2 * half * reach, ey - gdy * 2 * half * reach, ex, ey);
      stops = [[0, 0], [0.5, 0.4], [1, 1]];
    } else if (cfg.grad === 'edges') {
      gr = ctx.createRadialGradient(gcx, gcy, far * (1 - reach), gcx, gcy, far);
      stops = [[0, 0], [0.55, 0.4], [1, 1]];
    } else {
      gr = ctx.createRadialGradient(gcx, gcy, 0, gcx, gcy, diag * reach);
      stops = [[0, 1], [0.5, 0.55], [1, 0]];
    }
    for (const [p, a] of stops) gr.addColorStop(p, `rgba(${r},${g},${b},${(a * amt).toFixed(3)})`);
    ctx.save();
    if (opts.transparent) ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // glow: a soft neutral light from the side opposite the fade, added to every pixel with a little noise so the
  // slow ramp does not band (the Staking Rewards share cards use 20 levels of this from the top right)
  if (cfg.glow > 0 && !opts.transparent) {
    const im = ctx.getImageData(0, 0, W, H), d = im.data;
    const lx = cfg.glowX, ly = cfg.glowY, G = cl(cfg.glow, 0, 1) * 40;
    const gi = hexRgb((PALETTES[cfg.glowInk] || PALETTES.noir).a), gm = Math.max(gi[0], gi[1], gi[2]) || 1;
    const kr = gi[0] / gm, kg = gi[1] / gm, kb = gi[2] / gm;
    for (let y = 0, p = 0; y < H; y++) {
      const dy = (y / H - ly) * 1.2;
      for (let x = 0; x < W; x++, p += 4) {
        const dx = x / W - lx;
        let t = Math.sqrt(dx * dx + dy * dy) / 1.2;
        if (t >= 1) continue;
        t = 1 - t * t * (3 - 2 * t);
        const g = G * t + ((x * 7919 + y * 104729) % 97) / 97 - 0.5;
        if (g <= 0) continue;
        d[p] = Math.min(255, d[p] + g * kr); d[p + 1] = Math.min(255, d[p + 1] + g * kg); d[p + 2] = Math.min(255, d[p + 2] + g * kb);
      }
    }
    ctx.putImageData(im, 0, 0);
  }
  return { width: W, height: H, pitch, id: configId(cfg) };
}

export function renderDither(canvas, cfg, opts = {}) {
  const g = ditherSteps(canvas, cfg, opts);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// The same picture, drawn in short slices between frames so the page stays responsive. The canvas keeps its
// old contents until the new picture is ready. Returns { done: Promise, cancel() }; done resolves to null if cancelled.
export function renderDitherSliced(canvas, cfg, opts = {}) {
  const g = ditherSteps(canvas, cfg, opts);
  const slice = opts.sliceMs || 9;
  let stop = false;
  const done = new Promise((resolve) => {
    const tick = () => {
      if (stop) { resolve(null); return; }
      const t = performance.now();
      let r = g.next();
      while (!r.done && performance.now() - t < slice) r = g.next();
      if (r.done) resolve(r.value); else setTimeout(tick, 0);
    };
    setTimeout(tick, 0);
  });
  return { done, cancel() { stop = true; } };
}
