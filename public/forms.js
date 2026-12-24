// The shapes the dots can take. Network, city, ring, files and calendar are built from the app's records; the rest are for looks.
import { DENSE, MAX as N } from '/points.js';
import { MAT, SEA, SUN, VOYAGE, shipMesh } from '/sea.js';

export const COLORS = { claude: '#e07b57', astra: '#8f80ff', practice: '#b9b4aa', user: '#ffffff', duet: '#5fe3d0' };
export const STATUS = { next: '#8f80ff', doing: '#e07b57', done: '#f3eee6' };
export const GOLD = '#f5c451', CORAL = '#e07b57';
export const TAU = Math.PI * 2;
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Button, headline, and the color the screen takes on
export const FORMS = {
  brain: ['Brain', 'SECOND BRAIN', '#e07b57'], sphere: ['Sphere', 'SHAPE OF A THOUGHT', '#9a8cff'], spark: ['Spark', 'FIRST SPARK', '#f08a5a'], city: ['City', 'NEON CITY', '#ff4fa8'],
  swarm: ['Swarm', 'AGENT SWARM', '#ff4f78'], wheel: ['Code', 'CODE WHEEL', '#46e07a'], curtain: ['Threads', 'THREAD CURTAIN', '#45d6c8'], galaxy: ['Galaxy', 'SPIRAL MIND', '#f0a070'],
  bubbles: ['Bubbles', 'AGENT WORLDS', '#8fe59a'], pillars: ['Pillars', 'LIGHT PILLARS', '#ff5fae'], helix: ['DNA', 'DOUBLE HELIX', '#ffa04a'], ship: ['Ship', 'STORM SAILING', '#8fc4c0'],
  flock: ['Flock', 'FISH TO BIRDS', '#aebcff'], warp: ['Warp', 'LIGHT SPEED', '#a99cff'], cubes: ['Blocks', 'BLOCK CLUSTER', '#f0916a'], field: ['Field', 'ORBITAL FIELD', '#e58cff'],
  wires: ['Wires', 'WIRED TOGETHER', '#5fe0b8'], tree: ['Tree', 'LIGHT TREE', '#c8f06a'], ring: ['Words', 'WORD RING', '#ff8f7d'], layers: ['Network', 'SHARED CONTEXT', '#e0a184'],
  attractor: ['Orbit', 'CHAOTIC REASONING', '#e8906a'], diamonds: ['Layers', 'STACKED LIGHT', '#ff9050'], tesseract: ['4D cube', 'TESSERACT', '#ffa04a'], wave: ['Wave', 'CONFIDENCE WAVE', '#ffffff'],
  gold: ['Garden', 'GOLDEN GARDEN', '#f5c451'], mobius: ['Twist', 'ONE-SIDED RING', '#4fd8c8'], arcs: ['Arcs', 'JUMP MAP', '#ff7a55'], ribbon: ['Ribbon', 'RISING RIBBON', '#ffab45'],
  fan: ['Fan', 'DOT FAN', '#ffbf6a'], earth: ['Earth', 'EARTH RISE', '#6fb0ff'], hole: ['Black hole', 'EVENT HORIZON', '#ffb468'], knot: ['Knot', 'TREFOIL MANIFOLD', '#9a8cff'],
  clusters: ['Files', 'FILE CLUSTERS', '#f4b65a'], calendar: ['Days', 'TOKEN CALENDAR', '#ff8f63'], duet: ['Duet', 'DUET LINK', '#5fe3d0'],
};
/** The current scene's color, shared by the picture and the panels. */
export const theme = { accent: CORAL, light: '#d9d4cb' };

// Repeatable "random" numbers, so a form looks the same each time.
export const seeded = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const known = new Map();
export const rgb = (hex) => { if (!known.has(hex)) known.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))); return known.get(hex); };
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return x.map((v, i) => v + (y[i] - v) * t); };
export const grey = (v) => [v * 255, v * 252, v * 246];
// The top 12 reel draws its scenes with far more dots, each one finer and fainter so the picture stays clear
let dense = false;
export const densely = (fn) => { dense = true; try { return fn(); } finally { dense = false; } };
export const blank = (count, more) => { const n = dense ? DENSE : count, extra = count / n; if (dense) more = { ...more, size: Math.max(1, (more.size ?? 1.7) * 0.85), alpha: (more.alpha ?? 1) * extra ** 0.28 }; const f = { p: new Float32Array(n * 3), c: new Uint8Array(n * 3).fill(240), n, size: 1.7, fit: 1, alpha: 1, tilt: 0.16, ...more }; f.set = (i, x, y, z, color) => { const j = i * 3; f.p[j] = x; f.p[j + 1] = y; f.p[j + 2] = z; if (color) { const c = typeof color === 'string' ? rgb(color) : color; f.c[j] = c[0]; f.c[j + 1] = c[1]; f.c[j + 2] = c[2]; } }; return f; };
const folderOf = (p) => p.split('/').slice(0, -1).join('/');

export function sphere() {
  const f = blank(5200, { fit: 0.93, size: 1.8 }), r = seeded(4);
  for (let i = 0; i < f.n; i++) {
    const n = i % f.n, y = 1 - (2 * (n + 0.5)) / f.n, k = Math.sqrt(1 - y * y), a = n * 2.39996 + r() * 0.1;
    f.set(i, Math.cos(a) * k, y, Math.sin(a) * k, y > 0.25 ? mix('#f4f1ec', '#5b4bff', (y - 0.25) / 0.6 > 1 ? 1 : (y - 0.25) / 0.6) : y < -0.4 ? mix('#f4f1ec', CORAL, Math.min(1, (-0.4 - y) / 0.4)) : '#f4f1ec');
  }
  return f;
}

export function brain(items) {
  const f = blank(17000, { size: 1.35, alpha: 0.95 }), r = seeded(9);
  // Lobes in soft colors, like a scan
  const lobes = [[0.75, 0.25, 0.3, '#e9dc7a'], [0.1, 0.62, 0.3, '#f4f1ec'], [-0.72, 0.3, 0.3, '#9d7bff'], [0.35, -0.1, 0.6, '#f0a27e'], [-0.3, 0.05, 0.6, '#8fd0c4'], [-0.62, -0.45, 0, '#b48cff']];
  for (let i = 0; i < f.n; i++) {
    const u = r() * 2 - 1, a = r() * TAU, k = Math.sqrt(1 - u * u), part = r();
    let x = Math.cos(a) * k, y = u, z = Math.sin(a) * k, tone;
    if (part < 0.82) {
      // Two halves with folds, flat underneath. Dots gather on the ridges.
      let ridge = Math.sin(x * 10 + Math.sin(y * 8 + z * 3) * 2.2) * Math.cos(z * 9 + Math.sin(x * 6) * 1.6);
      if (ridge < -0.1 && r() < 0.6) { x += (r() - 0.5) * 0.18; y += (r() - 0.5) * 0.18; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; ridge = Math.sin(x * 10 + Math.sin(y * 8 + z * 3) * 2.2) * Math.cos(z * 9 + Math.sin(x * 6) * 1.6); }
      const skin = (part < 0.68 ? 1 : 0.6 + r() * 0.38) * (1 + 0.055 * ridge);
      x *= 1.08 * skin; y *= (y < 0 ? 0.52 : 0.72) * skin; z *= 0.72 * skin; z += Math.sign(z) * 0.045; y += 0.17 - 0.1 * x * x;
      const near = lobes.map(([lx, ly, lz, color]) => [(x - lx) ** 2 + (y - ly) ** 2 + (Math.abs(z) - lz) ** 2, color]).sort((p, q) => p[0] - q[0])[0];
      tone = mix('#e8e4dc', near[1], Math.max(0, 0.85 - near[0] * 1.5) * (0.35 + r() * 0.65)).map((v) => v * (0.62 + 0.38 * Math.max(0, ridge + 0.4)));
    } else if (part < 0.92) { const s = 0.72 + r() * 0.28; x = -0.62 + x * 0.36 * s; y = -0.44 + Math.round(y * 9) / 9 * 0.22 * s; z *= 0.44 * s; tone = mix('#cfc9ff', '#f4f1ec', r()); }
    else {
      // The cord, with a few loose nerves
      const down = r(), loose = r() < 0.3 ? Math.floor(r() * 7) - 3 : 0, w = 0.13 - down * 0.075;
      x = -0.16 - down * 0.16 + Math.cos(a) * w + loose * down * down * 0.11; z = Math.sin(a) * w + loose * down * 0.05; y = -0.3 - down * 0.78; tone = mix('#f4f1ec', '#d98f6c', down * 0.8);
    }
    f.set(i, x, y, z, tone);
  }
  // Each board item lights up its own patch
  items.slice(-14).forEach((item, n) => {
    const at = ((n * 431 + 77) % 9000) * 3, x = f.p[at], y = f.p[at + 1], z = f.p[at + 2], color = rgb(item.status === 'done' ? '#ffe0b8' : STATUS[item.status]);
    for (let i = 0; i < f.n; i++) { const j = i * 3; if ((f.p[j] - x) ** 2 + (f.p[j + 1] - y) ** 2 + (f.p[j + 2] - z) ** 2 < 0.03) f.c.set(color, j); }
  });
  return f;
}

export function spark(rays) {
  const f = blank(46000, { size: 1.5, fit: 1.02, tilt: 0.08, sway: 0.7 }), r = seeded(31);
  for (let i = 0; i < f.n; i++) {
    const [a, l] = rays[i % rays.length], t = Math.pow(r(), 0.72), dust = r() < 0.14, w = (dust ? 0.17 : 0.075) * Math.sqrt(r()), b = r() * TAU, d = t * l * (dust ? 1.12 : 1), side = Math.cos(b) * w;
    f.set(i, Math.cos(a) * d - Math.sin(a) * side, -Math.sin(a) * d - Math.cos(a) * side, Math.sin(b) * w * 1.6, dust ? mix('#7a3d28', '#f5c451', r() * 0.6) : mix('#ffe9d6', CORAL, Math.min(1, t * 1.25 + r() * 0.2)));
  }
  return f;
}

const box = (out, x0, x1, y0, y1, z0, z1) => {
  const quad = (...q) => { for (const k of [0, 1, 2, 0, 2, 3]) out.push(...q[k], 0, 0); };
  quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]); quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]); quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
};

// A skyline seen from low down. Every file gets a lit tower; the dim buildings fill out the city.
export function city(files, touched) {
  const f = blank(N, { size: 2.1, alpha: 1.35, tilt: 0.12, fit: 1.3, level: 1, sway: 0.26, kind: 7, tint: [0.42, 0.5, 0.95] }), r = seeded(77), cells = [], pitch = 0.17, base = -0.5;
  const gauss = () => (r() + r() + r() + r() - 2) * 0.87, lit = (c, v) => mix('#000000', c, Math.max(0, Math.min(1, v)));
  // Blocks of three with a street after each, ending at the water
  for (let gx = -16; gx <= 16; gx++) for (let gz = -11; gz <= 2; gz++) { const x = gx * pitch + Math.floor(gx / 3) * 0.05 - 0.04, z = gz * pitch + Math.floor(gz / 3) * 0.06; if (r() < 0.95) cells.push({ x, z, far: Math.hypot(x * 0.75, z + 0.1) + r() * 0.3 }); }
  cells.sort((a, b) => a.far - b.far);
  const list = files.slice(0, 150), blocks = [], solid = [], sums = [], beams = [], neon = ['#28d8ff', '#ff2f9c', '#a05cff', '#ffae42'];
  const crown = cells.reduce((b, c) => (Math.hypot(c.x, c.z + 0.55) < Math.hypot(b.x, b.z + 0.55) ? c : b));
  f.towers = list.length; f.spots = [];
  cells.forEach((c, i) => {
    const name = list[i], mine = touched.has(name), king = c === crown, back = Math.min(1, Math.max(0, (0.6 - c.z) / 1.3));
    // Downtown in the middle, a smaller one on each side, and one tower far above the rest
    const rise = Math.exp(-(c.x ** 2) / 0.2) + 0.7 * Math.exp(-((c.x - 1.15) ** 2) / 0.12) + 0.75 * Math.exp(-((c.x + 1.2) ** 2) / 0.14), tall = r() ** 2.2;
    const h = king ? 1.02 : 0.07 + r() * 0.14 + back * (rise * (0.16 + tall * 0.62) + tall * 0.28) + (name ? 0.05 : 0), w = king ? 0.07 : 0.045 + r() * 0.031, d = king ? 0.07 : 0.045 + r() * 0.03;
    const tone = Math.min(1, Math.max(0.25, (2.8 - Math.abs(c.x)) / 1.1)) * (0.45 + 0.55 * Math.min(1, (c.z + 2.1) / 1.3)) * (0.7 + r() * 0.3);
    const glow = mine ? '#ff8a4a' : king ? '#28d8ff' : r() < (h > 0.35 ? 0.75 : 0.22) ? neon[Math.floor(r() * 4)] : null, own = { z: c.z, x: c.x, tone, mine, glow, warm: r() < 0.68, sign: glow && r() < 0.4 ? r() * 0.5 + 0.3 : 0 };
    blocks.push({ ...own, w, d, y: base, h });
    if (h > 0.34) {
      const u = 0.05 + r() * 0.09; blocks.push({ ...own, sign: 0, w: w * 0.68, d: d * 0.68, y: base + h, h: u });
      if (king || r() < 0.6) { const mast = king ? 0.24 : 0.06 + r() * 0.1; blocks.push({ ...own, sign: 0, mast: true, w: 0.003, d: 0.003, y: base + h + u, h: mast }); }
      if (king || (h > 0.55 && beams.length < 5 && r() < 0.5)) beams.push({ x: c.x, y: base + h + u, z: c.z, lean: (r() - 0.5) * 0.7, color: glow ?? '#8fb8ff' });
    }
    f.spots.push({ name, at: [c.x, base + h, c.z], mine, h: Math.abs(c.x) < 1.2 ? h : 0 });
  });
  // Nearly black walls, so only the lights show and near towers hide the ones behind
  const wall = (v, ...q) => { for (const k of [0, 1, 2, 0, 2, 3]) solid.push(...q[k], v, 0); };
  let total = 0;
  for (const b of blocks) {
    const x0 = b.x - b.w, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h, z0 = b.z - b.d, z1 = b.z + b.d, v = b.tone * 0.22;
    wall(v * 0.32, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); wall(v * 0.5, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); wall(v * 0.18, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); wall(v * 0.6, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    total += (b.h + 0.05) * (b.w + 0.012) * (0.4 + b.tone) * (b.z > 0 ? 1.25 : 1); sums.push(total);
  }
  f.solid = new Float32Array(solid);
  const shore = 0.47, street = (k, gap) => (3 * k + 2.5) * pitch + k * 0.05 + gap;
  for (let i = 0; i < f.n; i++) {
    // Every eighth dot is a car. The graphics card drives them: half along the avenues, half across.
    if (i % 8 === 0) {
      const away = i % 32 < 16, across = i % 16 >= 8, lane = (away ? 0.016 : -0.016) + gauss() * 0.004, at = Math.floor(r() * 46) / 46 + r() ** 2 * 0.013, c = lit(away ? '#ff2a3c' : '#ffe9c4', 0.5 + r() * 0.5);
      if (across) f.set(i, (at * 2 - 1) * 2.8, base + 0.004, (r() < 0.35 ? shore - 0.03 : street(Math.floor(r() * 4) - 3, 0.03 + Math.floor(r() * 4) * 0.003)) + lane, c); else f.set(i, street(Math.floor(r() * 11) - 6, -0.015) + lane, base + 0.004, -1.9 + at * 2.36, c); continue;
    }
    const kind = r();
    if (kind < 0.1) { const up = Math.abs(gauss()) * 1.1; f.set(i, (r() * 2 - 1) * 3.4, base + up, -2.3, lit(mix('#ff3f8f', '#3b3bff', Math.min(1, up * 1.5)), (0.62 - up * 0.42) * (0.5 + 0.5 * r()))); continue; } // glow behind the skyline
    if (kind < 0.105) { f.set(i, (r() * 2 - 1) * 3.6, r() * 2.2 - 0.1, -2.4, grey(0.25 + r() * 0.6)); continue; }
    if (kind < 0.135 && beams.length) { const b = beams[Math.floor(r() * beams.length)], t = r() ** 0.8, wide = 0.004 + t * 0.06; f.set(i, b.x + b.lean * t + gauss() * wide, b.y + t * 1.1, b.z + gauss() * wide, lit(b.color, 0.55 * (1 - t) ** 1.4)); continue; }
    const pick = r() * total; let lo = 0, hi = sums.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < pick) lo = m + 1; else hi = m; }
    const b = blocks[lo], part = r(), side = (b.x > 0 ? -1 : 1) * (r() < 0.8 ? 1 : -1), u = r() * 2 - 1, edge = r() < 0.5 ? -1 : 1, up = r();
    let x, y, z, c, v;
    if (b.mast) { x = b.x + gauss() * 0.002; y = b.y + (up > 0.8 ? 1 : up) * b.h; z = b.z; c = up > 0.8 ? '#ff3030' : '#9fb4d8'; v = up > 0.8 ? 1.3 : 0.6; if (up > 0.8) { x += gauss() * 0.006; y += gauss() * 0.006; } }
    else if (part < 0.12) { const along = r() < 0.6; x = b.x + (along ? u : edge) * b.w; z = b.z + (along ? edge : u) * b.d; y = b.y + b.h; c = b.glow ?? '#7f93c8'; v = b.glow ? 1.4 : 0.5; } // roof line
    else if (part < (b.glow ? 0.26 : 0.16)) { x = b.x + edge * b.w; z = b.z + b.d; y = b.y + up * b.h; c = b.glow ?? '#5f74ac'; v = (b.glow ? 0.95 : 0.4) * (0.5 + up * 0.6); } // corners
    else if (b.sign && part < 0.4) { x = b.x + side * b.w * 1.03; z = b.z + b.d * (0.55 + u * 0.3); y = b.y + b.h * (b.sign + 0.3 * up); if (r() < 0.6) { x = b.x + b.w * (0.55 + u * 0.28); z = b.z + b.d * 1.03; } c = b.glow; v = 0.5 + 0.8 * Math.max(0, Math.sin(y * 210 + b.x * 40)); } // tall neon signs
    else {
      // Windows in rows, some rooms lit and some dark
      const front = r() < 0.62, cols = Math.max(3, Math.round(b.w * 100)), col = Math.floor(r() * cols), row = Math.floor((up * b.h) / 0.019), at = ((col + 0.22 + r() * 0.56) / cols) * 2 - 1, room = Math.sin(row * 12.9 + col * 78.2 + b.x * 371 + b.z * 911);
      y = b.y + Math.min(b.h, (row + 0.2 + r() * 0.5) * 0.019); x = b.x + (front ? at : side) * b.w; z = b.z + (front ? 1 : at) * b.d;
      v = room > 0.25 ? 0.9 + r() * 0.4 : room > -0.3 ? 0.3 : 0.07; c = room > 0.93 ? '#ffffff' : b.warm ? (room > 0.6 ? '#ffe0a8' : '#ffb25e') : room > 0.6 ? '#d3ecff' : '#7db4ff';
    }
    v *= b.tone;
    // The front rows shine back from the water
    if (b.z > -0.1 && r() < 0.34) { const deep = y - base; y = base - 0.01 - deep * 0.95; z = shore + r() * 0.01; v *= 0.85 * Math.max(0.12, 1 - deep * 1.5); }
    else if (b.h > 0.45 && b.z > -1 && r() < 0.1) { const deep = y - base; y = base - 0.01 - deep * 0.8; z = shore + r() * 0.01; v *= 0.55 * Math.max(0.1, 1 - deep); }
    f.set(i, x, y, z, lit(c, v));
  }
  return f;
}

// The dots for the ship scenes. They gather into sky, sea and ships, then the detailed picture in sea.js takes over.
export function voyage(ships = VOYAGE) {
  const f = blank(N, { size: 1.9, alpha: 1, level: 1, tilt: -0.058, bob: 0.007, sway: 0.17, fit: 1.2, paint: true, scene: ships }), r = seeded(12), sky = 34000, far = 78000, near = 132000;
  f.boat = [far, near, sky, SEA];
  const ramp = (list, t) => { const n = Math.max(0, Math.min(0.999, t)) * (list.length - 1), a = Math.floor(n); return mix(list[a], list[a + 1], n - a); };
  for (let k = 0; k < sky; k++) { const h = r() ** 1.5; f.set(k, (r() * 2 - 1) * 11, -0.1 + h * 4.6, -14, ramp(['#4a4b5e', '#d3a67e', '#8a7a7c', '#6a6172', '#3d3a4c'], h * 1.15 + (r() - 0.5) * 0.08)); }
  const water = (k, away) => { const z = 5 - away, x = (r() * 2 - 1) * (0.4 + away * 0.42), y = Math.sin(x * 4 + z * 2) * 0.02 + Math.sin(x * 9 - z * 7) * 0.014; f.set(k, x, SEA + y, z, ramp(['#101b22', '#24383f', '#47605f', '#9aa38c'], 0.35 + y * 12 + (r() - 0.5) * 0.4)); };
  for (let k = sky; k < far; k++) water(k, 5 + 32 * r() ** 2.4);
  for (let k = near; k < N; k++) water(k, 1.6 + 3.4 * r());
  // Spread over the ship's surfaces by area, far side first so near parts cover it
  const m = shipMesh(), tris = m.length / 30, area = new Float32Array(tris), sun = SUN.map((v) => v / Math.hypot(...SUN)), tone = ['#e9dfca', '#7a5232', '#1c1b20', '#b04a4a', '#ece8e0', '#3b5f9c', '#4a4038', '#ffc070', '#8a6a48', '#eeeae2', '#d8cdb8'].map(rgb);
  let total = 0; for (let n = 0; n < tris; n++) { const o = n * 30, a = [0, 1, 2].map((q) => m[o + 10 + q] - m[o + q]), b = [0, 1, 2].map((q) => m[o + 20 + q] - m[o + q]); total += m[o + 8] === MAT.gull ? 0 : Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) + 0.00002; area[n] = total; }
  const room = ships.map(([, z, size]) => (size * 5 / (5 - z)) ** 1.7), whole = room.reduce((a, b) => a + b); let k = far;
  [...ships.keys()].sort((a, b) => ships[a][1] - ships[b][1]).forEach((id, place) => {
    const [ox, oz, size, haze] = ships[id], end = place === ships.length - 1 ? near : k + Math.round((room[id] / whole) * (near - far)), list = [];
    for (let q = end - k; q > 0; q--) {
      const pick = r() * total; let lo = 0, hi = tris - 1; while (lo < hi) { const c = (lo + hi) >> 1; if (area[c] < pick) lo = c + 1; else hi = c; }
      let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const o = lo * 30, p = [0, 1, 2].map((q2) => m[o + q2] * (1 - u - v) + m[o + 10 + q2] * u + m[o + 20 + q2] * v), light = 0.42 + 0.62 * Math.abs(m[o + 3] * sun[0] + m[o + 4] * sun[1] + m[o + 5] * sun[2]); list.push([p, tone[Math.round(m[o + 8])].map((c) => Math.min(255, c * light) * (1 - haze) + 85 * haze)]);
    }
    list.sort((a, b) => a[0][2] - b[0][2]); for (const [p, c] of list) f.set(k++, p[0] * size + ox, SEA + p[1] * size, p[2] * size + oz, c);
  });
  if (ships.length > 3) f.facts = [['ships', ships.length]]; f.spots = ships.length > 3 ? [] : [{ name: 'ship / a', at: [-0.21, SEA + 1.17, 0], dir: 1, dy: -8 }, { name: 'bow / b', at: [0.84, SEA + 0.3, 0], dir: 1, dy: 26 }];
  return f;
}

/** How the ship rocks. The graphics card does the same sum for the dots. */
export const rock = ([x, y, z], t, sea) => { const a = Math.sin(t * 0.9) * 0.04, c = Math.cos(a), s = Math.sin(a), h = y - sea; return [x * c - h * s, sea + x * s + h * c + Math.sin(t * 1.3) * 0.016, z]; };

export function field() {
  const f = blank(60000, { size: 1.15, alpha: 0.72, tilt: 0.34, fit: 0.98 }), r = seeded(8), lines = 260;
  f.strands = lines;
  for (let i = 0; i < f.n; i++) {
    const n = i % lines, t = r() * TAU, wave = 1 + 0.05 * Math.sin(n * 1.9), a = (n / lines) * TAU + t * 0.55 + Math.sin(t * 2) * 0.1, tube = 0.5 * wave, d = 0.56 + Math.cos(t) * tube, inner = Math.max(0, 1 - (d - 0.05) / 0.42);
    f.set(i, Math.cos(a) * d, Math.sin(t) * 0.7 * wave, Math.sin(a) * d, inner > 0.5 ? mix('#c06bff', '#ffffff', (inner - 0.5) * 1.7 * r()) : mix(Math.sin(t) > 0 ? '#8b4dff' : '#ff3f7f', '#ff86c0', r() * 0.6));
  }
  return f;
}

// The project's own words wrapped around a ring: files, board items, decisions and recent activity.
export function ring(state, files) {
  const f = blank(2600, { size: 1.2, alpha: 0.7, tilt: 0.52, fit: 0.92 }), r = seeded(17), { project, agents } = state, R = 0.78, tube = 0.36;
  const at = (u, v) => [Math.sin(u) * (R + Math.cos(v) * tube), Math.sin(v) * tube, Math.cos(u) * (R + Math.cos(v) * tube)];
  const words = [...files.slice(0, 120), ...project.board.items.map((i) => i.text), ...project.board.decisions.map((d) => d.text), ...project.activity.map((a) => a.text), ...agents.map((a) => a.name), project.name].map((w) => w.replace(/\s+/g, ' ').slice(0, 34));
  const hot = new Set([...project.board.items.filter((i) => i.status === 'doing').map((i) => i.text), ...project.reviews.filter((q) => q.status === 'pending').map((q) => q.title)].map((w) => w.slice(0, 34)));
  const c = document.createElement('canvas'), g = c.getContext('2d'), rows = 22, h = 1024 / rows;
  c.width = 4096; c.height = 1024; g.fillStyle = '#060505'; g.fillRect(0, 0, 4096, 1024);
  for (let y = 0; y < rows; y++) {
    g.fillStyle = y % 2 ? '#100e0d' : '#181513'; g.fillRect(0, y * h, 4096, h - 3);
    for (let x = r() * 40; x < 4060;) {
      const w = words[Math.floor(r() * words.length)], bright = r(); g.font = `${bright > 0.72 ? 700 : 500} 31px "JetBrains Mono", Consolas, monospace`;
      const wide = g.measureText(w).width; if (x + wide > 4080) break;
      g.fillStyle = hot.has(w) ? '#ff7d6b' : bright > 0.72 ? '#ffffff' : bright > 0.35 ? '#a39c93' : '#625b54';
      if (bright > 0.965) { g.fillRect(x - 5, y * h + 2, wide + 10, h - 7); g.fillStyle = '#0a0807'; }
      g.fillText(w, x, y * h + h * 0.7); x += wide + 26 + r() * 70;
    }
  }
  f.words = c; f.wordCount = new Set(words).size;
  const mesh = [], U = 120, V = 36;
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const u = (i / U) * TAU, u2 = ((i + 1) / U) * TAU, v = Math.PI - (j / V) * TAU, v2 = Math.PI - ((j + 1) / V) * TAU, A = [...at(u, v), i / U, j / V], B = [...at(u2, v), (i + 1) / U, j / V], C = [...at(u2, v2), (i + 1) / U, (j + 1) / V], D = [...at(u, v2), i / U, (j + 1) / V];
    mesh.push(...A, ...B, ...C, ...A, ...C, ...D);
  }
  f.solid = new Float32Array(mesh);
  for (let i = 0; i < f.n; i++) { const p = at(r() * TAU, r() * TAU), k = 1.03 + r() * 0.12; f.set(i, p[0] * k, p[1] * k, p[2] * k, mix('#6b655e', '#ffffff', r())); }
  return f;
}

export const lorenz = (() => {
  const raw = []; let x = 0.1, y = 0, z = 20;
  for (let i = 0; i < 6400; i++) { const h = 0.0085, a = 10 * (y - x), b = x * (28 - z) - y, c = x * y - (8 / 3) * z; x += a * h; y += b * h; z += c * h; if (i >= 400) raw.push([x, y, z]); }
  return raw;
})();
export const lorenzAt = ([x, y, z]) => [x / 15, (z - 25) / 25, y / 30];
export function attractor() {
  const f = blank(24000, { size: 1, sway: 0.42, fit: 0.86, alpha: 0.42 }), tones = ['#cfc8bf', '#8a7dff', '#e08f64', '#a39c93', '#f0b090'], r = seeded(3);
  for (let i = 0; i < f.n; i++) { const n = r() * (lorenz.length - 2), a = Math.floor(n), t = n - a, p = lorenzAt(lorenz[a].map((v, k) => v + (lorenz[a + 1][k] - v) * t)); f.set(i, ...p, tones[Math.floor(a / 200) % 5]); }
  f.lines = Array.from({ length: 30 }, (_, n) => ({ color: tones[n % 5], alpha: 0.5, pts: lorenz.slice(n * 200, n * 200 + 201).map(lorenzAt) }));
  return f;
}

export function knot() {
  const strands = 44, f = blank(60000, { fit: 0.86, size: 1, alpha: 0.5 }), r = seeded(6);
  const at = (t) => [(Math.sin(t) + 2 * Math.sin(2 * t)) / 3, (Math.cos(t) - 2 * Math.cos(2 * t)) / 3, -Math.sin(3 * t) / 2.6];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
  f.strands = strands;
  for (let i = 0; i < f.n; i++) {
    const s = i % strands, t = r() * TAU, a = (s / strands) * TAU + t * 2, p = at(t), q = at(t + 0.01), dir = unit(q.map((n, k) => n - p[k])), n1 = unit(cross(dir, [0, 0, 1])), n2 = cross(dir, n1), w = (s % (strands / 2)) / (strands / 2);
    f.set(i, ...p.map((n, k) => n + (n1[k] * Math.cos(a) + n2[k] * Math.sin(a)) * 0.25), s < strands / 2 ? mix('#6a5cff', '#f4f1ec', w) : mix('#f4f1ec', '#e8794f', w));
  }
  f.marks = [0, 1, 2].map((k) => at((k * TAU) / 3 + 0.55));
  return f;
}

// One cluster for every file. Files an agent changed sit in the middle in coral.
export function clusters(files, touched) {
  const list = files.slice(0, 160).sort((a, b) => touched.has(b) - touched.has(a)), n = Math.max(1, list.length), f = blank(Math.min(60000, Math.max(9000, n * 1100)), { fit: 0.88, flat: true, size: 1.3, alpha: 0.9, tilt: 0 }), r = seeded(21);
  const folders = [...new Set(list.map(folderOf))], warm = ['#f4b65a', '#f4f1ec', '#e9dc7a', '#a39c93', '#f07f50', '#8f80ff', '#c9beb0'], space = 1.02 / Math.sqrt(n + 0.6);
  f.spots = []; f.folders = list.length ? folders.length : 0;
  for (let i = 0; i < f.n; i++) {
    const k = i % n, a = k * 2.39996, d = Math.sqrt(k + 0.3) * space, mine = touched.has(list[k]), u = r() * 2 - 1, b = r() * TAU, s = space * (mine ? 0.9 : 0.74) * Math.sqrt(1 - u * u) * Math.pow(r(), 0.3), x = Math.cos(a) * d, y = Math.sin(a) * d;
    f.set(i, x + Math.cos(b) * s, y + Math.sin(b) * s, u * space * 0.7, !list.length ? '#3a3632' : mix(mine ? CORAL : warm[folders.indexOf(folderOf(list[k])) % warm.length], '#ffffff', r() * 0.3));
    if (i < n && list.length) f.spots[k] = { name: list[k], at: [x, y, 0], mine };
  }
  return f;
}

// This year, a quarter on each row. A day lights up when tokens were used in this app.
export function calendar(days) {
  const f = blank(26000, { fit: 0.76, flat: true, size: 1.2, alpha: 0.9, tilt: 0 }), year = new Date().getFullYear(), first = new Date(year, 0, 1), length = Math.round((new Date(year + 1, 0, 1) - first) / 864e5), now = dayKey(new Date()), r = seeded(5);
  const sums = Array.from({ length }, (_, i) => Object.values(days[dayKey(new Date(year, 0, 1 + i))] ?? {}).reduce((t, u) => t + u.input + u.output + u.cacheRead + u.cacheWrite, 0)), top = Math.max(...sums, 1);
  f.labels = []; f.boxes = [0, 1, 2, 3].map((q) => 0.98 - q * 0.52); f.active = sums.filter(Boolean).length; f.total = sums.reduce((a, b) => a + b, 0);
  const place = Array.from({ length }, (_, d) => { const date = new Date(year, 0, 1 + d), q = Math.floor(date.getMonth() / 3), start = new Date(year, q * 3, 1), n = Math.round((date - start) / 864e5) + ((start.getDay() + 6) % 7); return { date, q, key: dayKey(date), x: -1.12 + (Math.floor(n / 7) + 0.5) * (2.24 / 14), y: f.boxes[q] - 0.07 - (n % 7) * 0.05 }; });
  for (const { date, q, key, x, y } of place) { if (date.getDate() === 1) f.labels.push({ text: date.toLocaleDateString('en-US', { month: 'short' }), at: [x - 0.03, f.boxes[q] + 0.03, 0] }); if (key === now) f.today = [x, y, 0]; }
  for (let i = 0; i < f.n; i++) { const d = i % length, { x, y, key } = place[d], today = key === now, w = today || sums[d] ? 0.058 : 0.04, h = today || sums[d] ? 0.019 : 0.012; f.set(i, x + (r() * 2 - 1) * w, y + (r() * 2 - 1) * h, 0, today ? '#ffffff' : sums[d] ? mix('#b98b6c', '#ff8f63', sums[d] / top) : grey(0.16 + r() * 0.14)); }
  return f;
}

// What agents share: everything on the left feeds the board, and every agent reads the board.
export function layers(state, files) {
  const { project, agents } = state, row = (i, n, h) => (n < 2 ? 0 : h - (i / (n - 1)) * h * 2), f = blank(4000, { flat: true, wide: true, size: 2.2, alpha: 1, tilt: 0 });
  f.inputs = [...project.board.decisions.map((d) => d.text), ...project.board.items.map((i) => i.text), ...files, 'project board', 'decisions', 'chat history', 'reviews', 'usage'].slice(0, 26);
  f.agents = agents;
  f.left = f.inputs.map((_, i) => [-0.72, row(i, f.inputs.length, Math.min(0.62, f.inputs.length * 0.045)), 0]);
  f.mid = Array.from({ length: 38 }, (_, i) => [0, row(i, 38, 0.84), 0]);
  f.right = agents.flatMap((a, k) => Array.from({ length: 7 }, (_, i) => [0.74, row(k, agents.length, 0.42) + row(i, 7, 0.1), 0]));
  const all = [...f.left, ...f.mid, ...f.right];
  for (let i = 0; i < f.n; i++) f.set(i, ...all[i % all.length], '#ffffff');
  f.links = f.left.length * f.mid.length + f.mid.length * f.right.length;
  return f;
}
