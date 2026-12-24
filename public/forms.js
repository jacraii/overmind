// The shapes the dots can take. Network, city, ring, files and calendar are built from the app's records; the rest are for looks.
import { MAX as N } from '/points.js';

export const COLORS = { claude: '#e07b57', astra: '#8f80ff', practice: '#b9b4aa', user: '#ffffff', duet: '#5fe3d0' };
export const STATUS = { next: '#8f80ff', doing: '#e07b57', done: '#f3eee6' };
export const GOLD = '#f5c451', CORAL = '#e07b57';
export const TAU = Math.PI * 2;
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Button, headline, and the color the screen takes on
export const FORMS = {
  brain: ['Brain', 'SECOND BRAIN', '#e07b57'], sphere: ['Sphere', 'SHAPE OF A THOUGHT', '#9a8cff'], spark: ['Spark', 'FIRST SPARK', '#f08a5a'], city: ['City', 'PARTICLE CITY', '#d3dade'],
  swarm: ['Swarm', 'AGENT SWARM', '#ff4f78'], wheel: ['Code', 'CODE WHEEL', '#46e07a'], curtain: ['Threads', 'THREAD CURTAIN', '#45d6c8'], galaxy: ['Galaxy', 'SPIRAL MIND', '#f0a070'],
  bubbles: ['Bubbles', 'AGENT WORLDS', '#8fe59a'], pillars: ['Pillars', 'LIGHT PILLARS', '#ff5fae'], helix: ['DNA', 'DOUBLE HELIX', '#ffa04a'], ship: ['Ship', 'STORM SAILING', '#8fc4c0'],
  flock: ['Flock', 'FISH TO BIRDS', '#aebcff'], warp: ['Warp', 'LIGHT SPEED', '#a99cff'], cubes: ['Blocks', 'BLOCK CLUSTER', '#f0916a'], field: ['Field', 'ORBITAL FIELD', '#e58cff'],
  wires: ['Wires', 'WIRED TOGETHER', '#5fe0b8'], tree: ['Tree', 'LIGHT TREE', '#c8f06a'], ring: ['Words', 'WORD RING', '#ff8f7d'], layers: ['Network', 'SHARED CONTEXT', '#e0a184'],
  attractor: ['Orbit', 'CHAOTIC REASONING', '#e8906a'], diamonds: ['Layers', 'STACKED LIGHT', '#ff9050'], tesseract: ['4D cube', 'TESSERACT', '#ffa04a'], wave: ['Wave', 'CONFIDENCE WAVE', '#ffffff'],
  gold: ['Garden', 'GOLDEN GARDEN', '#f5c451'], mobius: ['Twist', 'ONE-SIDED RING', '#4fd8c8'], arcs: ['Arcs', 'JUMP MAP', '#ff7a55'], ribbon: ['Ribbon', 'RISING RIBBON', '#ffab45'],
  fan: ['Fan', 'DOT FAN', '#ffbf6a'], earth: ['Earth', 'EARTH RISE', '#6fb0ff'], fleet: ['Fleet', 'STORM FLEET', '#a8cbbd'], knot: ['Knot', 'TREFOIL MANIFOLD', '#9a8cff'],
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
export const blank = (n, more) => { const f = { p: new Float32Array(n * 3), c: new Uint8Array(n * 3).fill(240), n, size: 1.7, fit: 1, alpha: 1, tilt: 0.16, ...more }; f.set = (i, x, y, z, color) => { const j = i * 3; f.p[j] = x; f.p[j + 1] = y; f.p[j + 2] = z; if (color) { const c = typeof color === 'string' ? rgb(color) : color; f.c[j] = c[0]; f.c[j + 1] = c[1]; f.c[j + 2] = c[2]; } }; return f; };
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
  const f = blank(N, { size: 1.45, alpha: 1, tilt: 0.21, fit: 1.3, level: 1, sway: 0.3 }), r = seeded(77), cells = [], pitch = 0.17;
  // Blocks of three with a street after each
  for (let gx = -14; gx <= 14; gx++) for (let gz = -9; gz <= 5; gz++) { const x = gx * pitch + Math.floor(gx / 3) * 0.05 + 0.1, z = gz * pitch + Math.floor(gz / 3) * 0.06; if (r() < 0.93) cells.push({ x, z, far: Math.hypot(x * 0.75, z + 0.1) + r() * 0.3 }); }
  cells.sort((a, b) => a.far - b.far);
  const list = files.slice(0, 150), base = -0.62, blocks = [], solid = [], sums = [];
  f.towers = list.length; f.spots = [];
  cells.forEach((c, i) => {
    const name = list[i], mine = touched.has(name), back = Math.min(1, Math.max(0, (0.8 - c.z) / 2));
    // Two downtowns with a dip between them, and a few towers far above the rest
    const rise = Math.exp(-((c.x + 0.55) ** 2) / 0.22) + 0.8 * Math.exp(-((c.x - 0.95) ** 2) / 0.12), tall = r() ** 3, h = 0.05 + r() * 0.13 + back * (rise * (0.16 + tall * 0.68) + tall * 0.25) + (name ? 0.05 : 0), w = 0.045 + r() * 0.031, d = 0.045 + r() * 0.03;
    const tone = Math.min(1, Math.max(0.1, (1.15 - c.z) / 0.8)) * Math.min(1, Math.max(0.2, (2.5 - Math.abs(c.x)) / 1.1)) * (0.5 + 0.5 * Math.min(1, (c.z + 2.1) / 1.2)) * (name ? 1.1 : 0.5 + r() * 0.5);
    blocks.push({ x: c.x, z: c.z, w, d, y: base, h, tone, mine });
    if (h > 0.4) { const u = 0.05 + r() * 0.08; blocks.push({ x: c.x, z: c.z, w: w * 0.68, d: d * 0.68, y: base + h, h: u, tone, mine }); if (r() < 0.6) blocks.push({ x: c.x, z: c.z, w: 0.004, d: 0.004, y: base + h + u, h: 0.06 + r() * 0.1, tone: 1, mine }); }
    f.spots.push({ name, at: [c.x, base + h, c.z], mine, h: Math.abs(c.x) < 1.2 ? h : 0 });
  });
  // Solid walls with a light side and a dark side, so every tower stands out from the next
  const wall = (v, ...q) => { for (const k of [0, 1, 2, 0, 2, 3]) solid.push(...q[k], v, 0); };
  let total = 0;
  for (const b of blocks) {
    const x0 = b.x - b.w, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h, z0 = b.z - b.d, z1 = b.z + b.d, v = b.tone;
    wall(v * 0.2, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); wall(v * 0.34, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); wall(v * 0.06, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); wall(v * 0.5, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    total += (b.h + 0.06) * (b.w + 0.012) * (0.35 + b.tone); sums.push(total);
  }
  f.solid = new Float32Array(solid);
  for (let i = 0; i < f.n; i++) {
    if (i % 30 === 0) { const z = -1.6 + r() * 2.8, car = r() < 0.12; f.set(i, (r() * 2 - 1) * 2.4, base, z, grey((car ? 1 : 0.3 * r()) * Math.max(0.08, (1.2 - z) / 2.4))); continue; }
    const pick = r() * total; let lo = 0, hi = sums.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < pick) lo = m + 1; else hi = m; }
    const b = blocks[lo], part = r(), side = (b.x > 0 ? -1 : 1) * (r() < 0.8 ? 1 : -1), u = r() * 2 - 1, edge = r() < 0.5 ? -1 : 1, up = r();
    let x, y, z, v;
    if (part < 0.1) { const along = r() < 0.6; x = b.x + (along ? u : edge) * b.w; z = b.z + (along ? edge : u) * b.d; y = b.y + b.h; v = 1.25; } // roof line
    else if (part < 0.22) { x = b.x + edge * b.w; z = b.z + b.d; y = b.y + up * b.h; v = 0.45 + r() * 0.5; } // corners
    else {
      // Windows in rows, some rooms lit and some dark
      const front = r() < 0.62, cols = Math.max(3, Math.round(b.w * 90)), col = Math.floor(r() * cols), row = Math.floor((up * b.h) / 0.021), at = ((col + 0.25 + r() * 0.5) / cols) * 2 - 1, room = Math.sin(row * 12.9 + col * 78.2 + b.x * 371 + b.z * 911);
      y = b.y + Math.min(b.h, (row + 0.2 + r() * 0.5) * 0.021); x = b.x + (front ? at : side) * b.w; z = b.z + (front ? 1 : at) * b.d;
      v = (room > 0.35 ? 0.95 + r() * 0.3 : room > -0.4 ? 0.4 : 0.14) * (front ? 1 : 0.8) * (0.55 + 0.45 * Math.min(1, up * 1.6));
    }
    v = Math.min(1, v * b.tone);
    f.set(i, x, y, z, b.mine ? mix('#1c0d08', '#ffb08c', v) : grey(v));
  }
  return f;
}

// A two-masted sailing ship on rough water, painted in dots: sky first, then far sea, ship and near sea, so nearer dots cover farther ones.
export function ship(fleet = false) {
  const f = blank(N, { size: 2.6, alpha: 1, level: 1, tilt: 0.2, sway: 0.2, fit: 1.12, paint: true }), r = seeded(12), sky = 24000, far = fleet ? 54000 : 70000, near = fleet ? 126000 : 116000, sea = -0.52;
  f.boat = [far, near, sky, sea];
  const dim = (c, v) => c.map((n) => Math.max(0, Math.min(255, n * v))), ramp = (list, t) => { const n = Math.max(0, Math.min(0.999, t)) * (list.length - 1), a = Math.floor(n); return mix(list[a], list[a + 1], n - a); };
  const edge = (x) => Math.min(1, Math.max(0, (2.25 - Math.abs(x)) / 0.9));
  // Sky: warm clouds along the horizon, thinning out to black higher up
  for (let i = 0; i < sky; i++) {
    const x = (r() * 2 - 1) * 2.3, h = r() ** 3.4 * 1.5, puff = 0.24 + 0.1 * Math.sin(x * 3.1 + 1) + 0.07 * Math.sin(x * 7.3) + 0.04 * Math.sin(x * 17), cloud = h < puff;
    f.set(i, x * 1.48, sea - 0.03 + h * 1.35, -2.3, dim(cloud ? ramp(['#6a5f6b', '#b98f78', '#f2cfa6', '#ffe9cc'], h / puff + (r() - 0.5) * 0.25) : ramp(['#8d8794', '#6f6c7c', '#3c3b48', '#15151b'], h / 1.2), edge(x) * (cloud ? 1 : 0.6)));
  }
  // Sea: steep little waves, dark in the troughs and pale on the crests
  const swell = (x, z) => 0.055 * (1 - 2 * Math.abs(Math.sin(x * 1.7 + z * 1.3 + 0.6 * Math.sin(z * 2.1)))) + 0.035 * (1 - 2 * Math.abs(Math.sin(x * 3.3 - z * 2.7 + 1.4))) + 0.014 * Math.sin(x * 13 + z * 11) + 0.008 * Math.sin(x * 29 - z * 23);
  const water = (i, z0, z1) => {
    const z = z0 + (z1 - z0) * r(), x = (r() * 2 - 1) * 2.3 * (1 - z * 0.2), y = swell(x, z), light = 0.42 + y * 5 + (swell(x + 0.04, z + 0.02) - y) * 9 + (r() - 0.5) * 0.12, haze = Math.max(0, (-0.9 - z) / 1.4);
    let c = ramp(['#0d1a20', '#1d3239', '#35525a', '#5d7c7c', '#93a898', '#e6e4cf'], light); const mist = rgb('#8d8a86'); c = c.map((v, k) => v + (mist[k] - v) * haze * 0.45);
    f.set(i, x, sea + y * (0.5 + Math.min(0.9, (z + 2.3) * 0.36)), z, dim(c, edge(x / (1 - z * 0.2)) * Math.min(1, Math.max(0.12, (1.45 - z) / 0.75))));
  };
  for (let i = sky; i < far; i++) water(i, -2.3, 0.02);
  for (let i = near; i < N; i++) water(i, 0.02, 1.4);
  // The ship is laid out on a flat plan, then the sails are given a belly
  const U = 172, at = ([x, y], z = 0) => [(x - 285) / U, sea + 0.085 + (322 - y) / U, z];
  const parts = [], line = (n, a, b, w, color, z = 0) => parts.push([n, () => { const t = r(), p = at([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], z); return [p[0] + (r() - 0.5) * w, p[1] + (r() - 0.5) * w, z + (r() - 0.5) * w, dim(rgb(color), 0.7 + r() * 0.4)]; }]);
  const cloth = (n, [a, b, c, d], belly, tones, z = 0, light = 0) => parts.push([n, () => {
    const u = r(), v = r(), p = [0, 1].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v), puff = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08)), seam = Math.abs(((u * 5) % 1) - 0.5) > 0.46 ? -0.09 : 0;
    const q = at([p[0] + puff * belly * 26, p[1] + puff * 3], z + puff * belly); return [...q, ramp(tones, 0.3 + light + 0.42 * u + 0.3 * puff - 0.34 * v * (1 - u) + seam + (r() - 0.5) * 0.1)];
  }]);
  const canvas = ['#3f4048', '#76736f', '#b5ab9b', '#e6dbc6', '#fff8e8'], wood = '#a07a55', rope = '#6f6860';
  // Ropes, masts and flags
  for (const [a, b] of [[[194, 128], [160, 316]], [[208, 176], [258, 132]], [[258, 130], [246, 308]], [[270, 180], [412, 286]], [[262, 150], [436, 278]], [[243, 240], [284, 220]]]) line(260, a, b, 0.004, rope, -0.02);
  line(1500, [194, 126], [245, 312], 0.016, wood); line(1500, [258, 128], [309, 312], 0.016, wood);
  cloth(700, [[196, 130], [229, 137], [226, 143], [199, 141]], 0.05, ['#8c8a88', '#f4f1ec'], 0, 0.3); cloth(420, [[260, 130], [272, 138], [271, 142], [264, 142]], 0.02, ['#24406b', '#5f8ac4'], 0, 0.2);
  cloth(700, [[166, 206], [178, 212], [184, 236], [176, 236]], 0.02, ['#1f3f77', '#3f6fb5'], 0, 0.2); cloth(600, [[178, 212], [189, 210], [188, 232], [184, 236]], 0.02, ['#8f2f33', '#f2e6dc', '#c7484a'], 0, 0.1);
  // Sails, back to front
  cloth(1100, [[194, 164], [222, 166], [226, 175], [198, 177]], 0.05, canvas, 0, 0.12);
  cloth(5200, [[194, 194], [243, 190], [246, 221], [184, 238]], 0.12, canvas);
  cloth(8200, [[186, 238], [222, 226], [242, 300], [158, 316]], 0.14, canvas, 0, -0.06);
  line(500, [182, 239], [246, 222], 0.014, wood, 0.05); line(400, [192, 193], [246, 189], 0.012, wood, 0.03); line(500, [156, 317], [244, 303], 0.014, wood, 0.05);
  cloth(1100, [[256, 166], [286, 169], [289, 178], [262, 178]], 0.05, canvas, 0, 0.12);
  cloth(8400, [[250, 230], [287, 221], [308, 306], [240, 313]], 0.15, canvas, 0.02);
  cloth(6200, [[254, 191], [312, 183], [335, 215], [246, 229]], 0.15, canvas, 0.04, 0.05);
  line(700, [244, 230], [342, 213], 0.014, wood, 0.08); line(450, [251, 191], [314, 182], 0.012, wood, 0.05); line(600, [286, 222], [309, 312], 0.016, wood, 0.12);
  cloth(3800, [[290, 222], [294, 224], [346, 303], [312, 307]], 0.08, canvas, 0.03, -0.02);
  cloth(5000, [[304, 222], [309, 223], [410, 288], [352, 304]], 0.1, canvas, 0.05, 0.08);
  line(1000, [346, 309], [440, 276], 0.018, wood, 0.03); cloth(700, [[406, 262], [440, 272], [444, 280], [414, 270]], 0.05, ['#8c8a88', '#f4f1ec'], 0.03, 0.25);
  // Hull last, with a pale stripe
  parts.push([7000, () => { const t = r(), v = r(), side = 0.09 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), x = 156 + t * 200 + (t < 0.15 ? v * 20 * (1 - t / 0.15) : 0) - (t > 0.9 ? v * 14 * ((t - 0.9) / 0.1) : 0), y = 317 - t * 9 + v * 19; return [...at([x, y], side), v > 0.2 && v < 0.29 ? mix('#a89c86', '#e6dcc6', r()) : v < 0.07 ? rgb(wood) : dim(rgb('#23252c'), 0.7 + r() * 0.7)]; }]);
  // Dots go in the order the parts were added, so later parts cover earlier ones
  const sum = parts.reduce((t, [n]) => t + n, 0); let k = far, seen = 0;
  // Middle x, distance, size and how much haze is on it. The last ship is the nearest.
  const ships = fleet ? [[-1.5, -1.9, 0.26, 0.5], [1.9, -1.7, 0.28, 0.45], [0.35, -1.5, 0.4, 0.3], [-1.05, -0.9, 0.44, 0.15], [1.25, -0.6, 0.6, 0.05], [-0.2, -0.05, 0.78, 0]] : [[0, 0, 1, 0]], room = ships.map(([, , size]) => size ** 1.6), whole = room.reduce((p, q) => p + q);
  let start = far;
  ships.forEach(([ox, oz, size, haze], n) => {
    const stop = n === ships.length - 1 ? near : start + Math.round((room[n] / whole) * (near - far)); seen = 0;
    for (const [w, make] of parts) { seen += w; const end = start + Math.round((seen / sum) * (stop - start)); for (; k < end; k++) { const [x, y, z, c] = make(); f.set(k, x * size + ox, sea + (y - sea) * size + (fleet ? 0.03 : 0), z * size + oz, c.map((v, i) => v + ([120, 110, 105][i] - v) * haze)); } }
    start = stop;
  });
  if (fleet) f.facts = [['ships', 6]]; f.spots = fleet ? [] : [{ name: 'ship / a', at: at([258, 130]), dir: 1, dy: -8 }, { name: 'bow / b', at: at([440, 277], 0.03), dir: 1, dy: -46 }];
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
