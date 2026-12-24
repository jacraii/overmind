// More forms for the big picture, after the owner's reference videos. "Swarm", "Wires" and "Duet" use the app's records; the rest are for looks.
import { TAU, blank, grey, mix, rgb, seeded } from '/forms.js';

const ramp = (list, t) => { const n = Math.max(0, Math.min(0.9999, t)) * (list.length - 1), a = Math.floor(n); return mix(list[a], list[a + 1], n - a); };
const dim = (c, v) => (typeof c === 'string' ? rgb(c) : c).map((n) => Math.max(0, Math.min(255, n * v)));
const gauss = (r) => (r() + r() + r() + r() - 2) * 0.87;
// Fills a form from a list of [weight, function returning x, y, z, color]
function compose(n, opts, seed, parts) {
  const f = blank(n, opts), r = seeded(seed), sums = []; let total = 0;
  for (const [w] of parts) sums.push(total += w);
  for (let i = 0; i < f.n; i++) { const pick = r() * total; let lo = 0, hi = sums.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < pick) lo = m + 1; else hi = m; } f.set(i, ...parts[lo][1](r)); }
  return f;
}
const line = (a, b, color, w = 0.004, weight = 1) => [Math.hypot(...a.map((v, k) => v - b[k])) * weight, (r) => { const t = r(); return [...a.map((v, k) => v + (b[k] - v) * t + (r() - 0.5) * w), typeof color === 'function' ? color(t, r) : color]; }];
const curve = (p, color, w = 0.004, weight = 1) => [Math.hypot(...p[0].map((v, k) => v - p[3][k])) * weight, (r) => { const t = r(), u = 1 - t; return [...[0, 1, 2].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k] + (r() - 0.5) * w), typeof color === 'function' ? color(t, r) : color]; }];
const ball = ([x, y, z], size, color, weight = 1) => [weight, (r) => { const d = Math.abs(gauss(r)); const u = r() * 2 - 1, a = r() * TAU, k = Math.sqrt(1 - u * u); return [x + Math.cos(a) * k * d * size, y + u * d * size, z + Math.sin(a) * k * d * size, typeof color === 'function' ? color(d, r) : dim(color, 1.1 - d * 0.7)]; }];
// Rows of short dashes that read as text from far away
const script = (x0, x1, y0, y1, rows, color, weight = 1, z = 0) => [(x1 - x0) * (y1 - y0) * weight, (r) => { for (;;) { const row = Math.floor(r() * rows), x = r(), cell = Math.floor(x * (x1 - x0) * 46); if (Math.sin(cell * 91.7 + row * 47.3 + y0 * 31) > -0.1 && x < 0.55 + 0.45 * Math.sin(row * 7.7) ** 2) return [x0 + x * (x1 - x0), y1 - ((row + 0.2 + r() * 0.42) / rows) * (y1 - y0), z, dim(color, 0.45 + 0.55 * Math.abs(Math.sin(cell * 3.1 + row)))]; } }];

export function galaxy() {
  return compose(90000, { size: 1.15, alpha: 0.75, tilt: 0.82, fit: 1.2, level: 0.35, facts: [['arms', 2]], notes: [{ t: 'core', at: [0, 0, 0] }] }, 41, [
    [0.24, (r) => { const d = Math.abs(gauss(r)) * 0.42, a = r() * TAU; return [Math.cos(a) * d, gauss(r) * 0.09, Math.sin(a) * d, ramp(['#fff3e2', '#ffc08a', '#e07b57', '#5e2f22'], d * 2.4)]; }],
    [0.66, (r) => { const d = 0.16 + r() ** 0.8 * 1.35, a = Math.floor(r() * 2) * Math.PI + Math.log(d + 0.12) * 3.1 + gauss(r) * (0.62 - d * 0.18); return [Math.cos(a) * d, gauss(r) * 0.05, Math.sin(a) * d, dim(ramp(['#ffb37f', '#f7e8dc', '#a99cff', '#5a4dff', '#3a33b8'], d / 1.45 + (r() - 0.5) * 0.25), 0.45 + r() * 0.7)]; }],
    [0.1, (r) => { const d = r() * 1.7, a = r() * TAU; return [Math.cos(a) * d, gauss(r) * 0.12, Math.sin(a) * d, grey(0.25 + r() * 0.6)]; }]]);
}

/** A black hole with a glowing disk, and the light behind it bent into a halo. */
export function hole() {
  const hot = ['#fffaf0', '#ffe3b0', '#ffb05c', '#e0662a', '#7a2a12', '#2a0e08'];
  return compose(170000, { size: 1.2, alpha: 0.8, tilt: 0.15, sway: 0.1, level: 1, kind: 6, fit: 1.12, facts: [['horizon', 'r = 2GM/c²'], ['time', 'slowed']] }, 61, [
    [0.66, (r) => { for (;;) { const s = r() ** 1.35, d = 0.5 + s * 1.05, band = 0.5 + 0.28 * Math.sin(d * 61) + 0.22 * Math.sin(d * 143 + 1); if (r() > 0.25 + band) continue; const a = r() * TAU; return [Math.cos(a) * d, gauss(r) * 0.007 * (1 + s), Math.sin(a) * d || 0.001, dim(ramp(hot, s * 0.95), 0.55 + band * 0.6)]; } }],
    [0.07, (r) => { const a = r() * TAU, d = 0.408 + Math.abs(gauss(r)) * 0.004; return [Math.cos(a) * d, Math.sin(a) * d, 0, '#fff4de']; }],
    [0.24, (r) => { for (;;) { const a = r() * TAU, up = Math.sin(a), wide = up > 0 ? 0.15 : 0.07, s = r() ** 1.5, d = 0.43 + s * wide, band = 0.5 + 0.5 * Math.sin(d * 190); if (r() > (up > 0 ? 1 : 0.6) * (0.35 + 0.65 * band)) continue; return [Math.cos(a) * d, up * d, 0, ramp(hot, 0.06 + s * 0.6)]; } }],
    [0.012, (r) => { const a = r() * TAU, d = 1.05 + r() * 1.5; return [Math.cos(a) * d, Math.sin(a) * d, 0, grey(0.3 + r() * 0.7)]; }]]);
}
export function helix() {
  const parts = [], at = (y, k) => [Math.cos(y * 4.3 + k * Math.PI) * 0.46, y, Math.sin(y * 4.3 + k * Math.PI) * 0.46];
  const tones = [['#ffce7a', '#ff9440', '#e0603a'], ['#c9c2ff', '#7d6bff', '#4a3fe0']];
  for (const k of [0, 1]) parts.push([3.2, (r) => { const y = (r() * 2 - 1) * 1.25, p = at(y, k), a = r() * TAU, w = 0.034 * Math.sqrt(r()); return [p[0] + Math.cos(a) * w, y + Math.sin(a) * w, p[2] + gauss(r) * 0.02, ramp(tones[k], (y + 1.25) / 2.5)]; }]);
  for (let i = 0; i < 38; i++) { const y = -1.22 + i * 0.066; parts.push(line(at(y, 0), at(y, 1), (t, r) => dim(t < 0.5 ? '#ff9f55' : '#8d7dff', 0.5 + r() * 0.6), 0.008, 0.1)); for (const k of [0, 1]) parts.push(ball(at(y, k), 0.032, '#fff4e4', 0.03)); }
  parts.push([0.35, (r) => [gauss(r) * 1.7, (r() * 2 - 1) * 1.2, gauss(r) * 1.4, grey(0.2 + r() * 0.4)]]);
  return compose(70000, { size: 1.2, alpha: 0.75, tilt: 0.12, facts: [['strands', 2], ['rungs', 38]], notes: [{ t: 'strand / a', at: at(0.62, 0) }, { t: 'strand / b', at: at(-0.4, 1) }] }, 42, parts);
}

// Streaks that fly outward for ever
export function warp() {
  const f = blank(80000, { size: 1.5, alpha: 0.9, tilt: 0, sway: 0.01, level: 1, fit: 1.15, kind: 1, facts: [['streaks', 900]] }), r = seeded(43);
  const streaks = Array.from({ length: 900 }, () => { const a = r() * TAU, up = Math.sin(a); return { a, from: r() * 2.6, long: 0.05 + r() * 0.42, w: r() < 0.12 ? 0.006 : 0.0015, c: r() < 0.25 ? '#ffffff' : up > 0.15 ? mix('#7b6cff', '#c9c4ff', r()) : up < -0.25 ? mix('#ff8a3c', '#ffd28a', r()) : mix('#ff9d6b', '#f4f1ff', r()) }; });
  for (let i = 0; i < f.n; i++) { const s = streaks[i % 900], t = r(), l = 0.02 + s.from + s.long * t, a = s.a + (r() - 0.5) * s.w; f.set(i, Math.cos(a) * l, Math.sin(a) * l, 0, dim(s.c, 0.25 + t * 0.85)); }
  return f;
}

// One hub for each of your agents
export function swarm({ agents }) {
  const parts = [], notes = [], top = [0, 0.98, 0], N = 190, sprite = ['0111110', '1111111', '1011101', '1111111', '0101010', '1010101'], cells = sprite.flatMap((s, y) => [...s].flatMap((c, x) => (c === '1' ? [[x - 3, 2.5 - y]] : [])));
  const hubs = agents.map((a, i) => ({ a, at: [agents.length < 2 ? 0 : -0.78 + (i / (agents.length - 1)) * 1.56, 0.5, 0] }));
  const place = (k) => { const d = Math.sqrt((k + 0.5) / N), a = k * 2.39996; return [Math.cos(a) * d * 1.55, -0.36, Math.sin(a) * d * 1.05]; };
  parts.push(ball(top, 0.05, '#ffffff', 0.3));
  for (const h of hubs) {
    const on = h.a.status === 'off' ? 0.55 : 1.1; notes.push({ t: h.a.name.toLowerCase(), at: h.at });
    for (let k = 0; k < 7; k++) parts.push(curve([top, [top[0], 0.8, 0], [h.at[0], 0.82, 0], h.at], (t, r) => dim('#ff4470', on * (0.6 + r() * 0.6)), 0.03, 0.5));
    parts.push(ball(h.at, 0.035, '#ffd7e0', 0.25));
  }
  for (let k = 0; k < N; k++) {
    const p = place(k), hub = [...hubs].sort((a, b) => Math.abs(a.at[0] - p[0] * 0.6) - Math.abs(b.at[0] - p[0] * 0.6))[0], c = k % 9 === 4 ? '#ff3f6c' : k % 4 === 1 ? '#8d858a' : '#f6f0f2', size = k === 0 ? 0.021 : 0.0098;
    if (hub) parts.push(line(hub.at, p, (t) => dim('#ff3f6c', 0.62 - t * 0.42), 0.003, 0.16));
    parts.push([k === 0 ? 0.5 : 0.15, (r) => { const [x, y] = cells[Math.floor(r() * cells.length)]; return [p[0] + (x + r() - 0.5) * size, p[1] + (y + r() - 0.5) * size, p[2], k === 0 ? '#ff3f6c' : c]; }]);
  }
  return compose(120000, { size: 1.25, alpha: 0.75, tilt: 0.42, sway: 0.28, level: 0.55, kind: 2, fit: 1.08, notes, facts: [['hubs', hubs.length], ['ready', agents.filter((a) => a.connected).length]] }, 44, parts);
}

export function wheel() {
  const parts = [], on = (a, d) => [Math.cos(a) * d, Math.sin(a) * d, 0], r0 = seeded(45);
  // Rings of code
  parts.push([9, (r) => { for (;;) { const row = Math.floor(r() * 11), a = r() * TAU, cell = Math.floor(a * 62), block = Math.floor(a * 9); if (Math.sin(cell * 12.9 + row * 78.2) > -0.05 && Math.sin(block * 5.1) > -0.75) return [...on(a, 0.7 + (row + r() * 0.5) * 0.0215), Math.sin(cell * 3.3 + row * 9.1) > 0.82 ? '#ff5a4a' : Math.sin(cell * 1.7 + row) > 0.1 ? dim('#e9fff0', 0.6 + r() * 0.5) : '#3fd46f']; } }]);
  for (const d of [0.68, 0.945, 0.96]) parts.push([0.7, (r) => [...on(r() * TAU, d + r() * 0.003), '#2f9d55']]);
  // Bars around the outside
  for (let i = 0; i < 420; i++) { const a = (i / 420) * TAU, l = 0.03 + 0.3 * Math.abs(Math.sin(i * 0.11) * Math.sin(i * 0.037 + 1)) * (0.4 + r0() * 0.8); parts.push(line(on(a, 0.98), on(a, 0.98 + l), i % 17 === 0 ? '#ffffff' : i % 29 === 0 ? '#ff5a4a' : (t) => dim('#46e07a', 0.9 - t * 0.6), 0.003, 0.7)); }
  // Threads across the middle
  for (let i = 0; i < 230; i++) { const a = r0() * TAU, b = a + 0.7 + r0() * 2.6, c = r0(); parts.push(curve([on(a, 0.67), on(a, 0.25), on(b, 0.25), on(b, 0.67)], dim(c < 0.62 ? '#1f7a3f' : c < 0.9 ? '#7d8f83' : '#8a2f28', 0.7), 0.002, 0.4)); }
  for (let i = 0; i < 9; i++) { const a = r0() * TAU, b = a + 0.5 + r0() * 0.9; parts.push(curve([on(a, 0.66), on(a, 0.36), on(b, 0.36), on(b, 0.66)], (t, r) => dim(['#4dff84', '#ffffff', '#ff4a3c'][i % 3], 0.35 + r() * 0.8), 0.028, 4)); }
  return compose(150000, { size: 1.15, alpha: 0.8, tilt: 0, sway: 0.12, level: 1, kind: 5, fit: 1.12, facts: [['rings', 11], ['bars', 420]] }, 45, parts);
}

export function bubbles() {
  const r0 = seeded(46), parts = [], spheres = [[0, 0, 0, 0.84, 0]];
  for (let i = 0; i < 15; i++) { const a = i * 2.39996, d = 0.72 + r0() * 0.62, u = (r0() - 0.5) * 1.3; spheres.push([Math.cos(a) * d * 1.15, u, Math.sin(a) * d, 0.15 + r0() * 0.27, 1 + (i % 4)]); }
  const tones = [['#d9f5d0', '#8fe59a', '#e8c9b4'], ['#63d97c', '#2f9d55'], ['#8fe59a', '#e9fff0'], ['#ff8f7a', '#c4584a'], ['#4fc070', '#a8e6b4']];
  for (const [x, y, z, d, tone] of spheres) for (let k = 0, n = Math.round(50 + d * 190); k < n; k++) {
    // Loose circles around the ball, a little off center
    const a = r0() * TAU, u = r0() * 2 - 1, s = Math.sqrt(1 - u * u), n1 = [Math.cos(a) * s, u, Math.sin(a) * s], l = Math.hypot(n1[0], n1[2]) || 1, e1 = [n1[2] / l, 0, -n1[0] / l], e2 = [n1[1] * e1[2], n1[2] * e1[0] - n1[0] * e1[2], -n1[1] * e1[0]], off = (r0() - 0.5) * 0.9, q = Math.sqrt(1 - off * off), from = r0() * TAU, span = 1.4 + r0() * 4.6, c = tones[tone][Math.floor(r0() * tones[tone].length)];
    parts.push([d * q * span * 0.1, (r) => { const t = from + r() * span, m = (v) => d * (n1[v] * off + (e1[v] * Math.cos(t) + e2[v] * Math.sin(t)) * q); return [x + m(0), y + m(1), z + m(2), dim(c, 0.4 + r() * 0.55)]; }]);
  }
  return compose(165000, { size: 1, alpha: 0.5, tilt: 0.15, fit: 1.12, facts: [['bubbles', spheres.length]] }, 46, parts);
}

export function curtain() {
  const r0 = seeded(47), parts = [], posts = [-1.5, -0.5, 0.5, 1.5], tones = [['#45d6c8', '#2f8f9d', '#ff8a3c'], ['#5ad1ff', '#f4f1ec', '#45d6c8'], ['#ffd23f', '#f5a04a', '#fff3c4'], ['#c56bff', '#ff5a8a', '#ff9d5a']];
  for (let i = 0; i < 640; i++) {
    const x = (r0() * 2 - 1) * 2.1, k = posts.reduce((b, p, n) => (Math.abs(p - x) < Math.abs(posts[b] - x) ? n : b), 0), o = posts[k] + (r0() - 0.5) * 0.17, y = 0.62 + r0() * 0.1, c = r0() < 0.4 ? grey(0.35 + r0() * 0.4) : tones[k][Math.floor(r0() * 3)], v = 0.45 + r0() * 0.6;
    parts.push(curve([[x, y, 0], [x, 0.36, 0], [o, 0.5, 0], [o, 0.12, 0]], dim(c, v), 0.002, 1.2), line([o, 0.12, 0], [o + (r0() - 0.5) * 0.03, -1.15, 0], dim(c, v * 0.7), 0.002, 0.42));
  }
  parts.push([26, (r) => [(r() * 2 - 1) * 2.1, 0.7 + r() * 0.5, 0, grey(r() ** 2 * 0.62)]]);
  for (let i = 0; i < 44; i++) { const x = (r0() * 2 - 1) * 2, w = 0.05 + r0() * 0.3, y = 0.6 + r0() * 0.1; parts.push(line([x, y, 0], [x + w, y, 0], tones[Math.floor(r0() * 4)][Math.floor(r0() * 3)], 0.012, 5)); }
  for (const x of [-1.36, -0.36, 0.64]) { for (const y of [0.05, -0.5, -1.02]) parts.push(line([x, y, 0], [x + 0.72, y, 0], '#4a5557', 0.002, 1.4)); parts.push(script(x + 0.03, x + 0.7, -0.45, 0, 11, '#a9bcbc', 22), script(x + 0.03, x + 0.7, -1, -0.55, 11, '#7f9394', 18)); }
  return compose(170000, { size: 1.1, alpha: 0.72, tilt: 0.02, sway: 0.16, level: 1, kind: 2, fit: 1.02, facts: [['threads', 640]] }, 47, parts);
}

// Fish that gather into a swarm and fly off as birds
export function flock(step) {
  const r0 = seeded(48), more = { size: 1.3, alpha: 0.9, tilt: 0.05, sway: 0.3, level: 0.5, kind: 3, hold: [2.6, 1.6, 4][step], facts: [['now', ['fish', 'swarm', 'birds'][step]]] };
  if (step === 1) return compose(60000, { ...more, fit: 1.1 }, 49, [[1, (r) => { const a = r() * TAU * 1.6, d = 0.12 + a * 0.085, w = gauss(r) * 0.16; return [Math.cos(a) * (d + w) * 1.25, Math.sin(a) * (d + w) * 0.62 + gauss(r) * 0.1, gauss(r) * 0.4, grey(0.35 + r() * 0.65)]; }], [0.35, (r) => [gauss(r) * 1.5, gauss(r) * 0.7, gauss(r) * 0.6, grey(0.2 + r() * 0.5)]]]);
  if (step === 2) {
    const birds = Array.from({ length: 1500 }, () => { const t = r0() * 2 - 1, a = r0() * TAU, k = Math.sqrt(r0()), thick = 0.34 * (1 - t * t) + 0.05 + 0.09 * Math.sin(t * 7); return { x: t * 1.35, y: 0.32 * Math.sin(t * 2.6) + Math.sin(a) * k * thick, z: Math.cos(a) * k * 0.4, s: 0.009 + r0() * 0.017, lean: (r0() - 0.5) * 0.8, up: 0.35 + r0() * 0.9 }; });
    return compose(52000, { ...more, fit: 1.15 }, 50, [[1, (r) => { const b = birds[Math.floor(r() * 1500)], t = r() * 2 - 1, u = Math.abs(t) * b.up * (1 - Math.abs(t) * 0.45); return [b.x + (t * Math.cos(b.lean) - u * Math.sin(b.lean)) * b.s * 1.6, b.y + (t * Math.sin(b.lean) + u * Math.cos(b.lean)) * b.s * 1.6, b.z, mix('#8f9ce8', '#ffffff', r())]; }]]);
  }
  const fish = Array.from({ length: 190 }, () => { const big = r0() < 0.12; return { x: (r0() * 2 - 1) * 1.9, y: (r0() * 2 - 1) * 1.05, z: r0() * 1.2 - 0.6, s: big ? 0.1 + r0() * 0.08 : 0.024 + r0() * 0.035, dir: r0() < 0.75 ? 1 : -1, fat: 0.32 + r0() * 0.25 }; });
  return compose(70000, more, 48, fish.map((q) => [q.s ** 1.25, (r) => {
    const part = r(); let x, y, v = 0.65 + r() * 0.35;
    if (part < 0.5) { const a = r() * TAU; x = Math.cos(a); y = Math.sin(a) * q.fat * (1 - 0.25 * Math.cos(a)); }
    else if (part < 0.68) { const t = r(), s = r() < 0.5 ? -1 : 1; x = -0.92 - t * 0.5; y = s * (0.04 + t * 0.36); if (r() < 0.3) { x = -1.42 + 0.2 * r(); y *= 0.9; } }
    else if (part < 0.76) { const t = r(); x = -0.35 + t * 0.75; y = q.fat * 1.05 + Math.sin(t * Math.PI) * 0.2; }
    else if (part < 0.8) { const a = r() * TAU; x = 0.68 + Math.cos(a) * 0.07; y = 0.1 + Math.sin(a) * 0.07; }
    else { x = r() * 1.7 - 0.9; y = (r() * 2 - 1) * q.fat * Math.sqrt(1 - x * x) * 0.9; v = (Math.sin(x * 34) * Math.sin(y * 40) > 0.2 ? 0.45 : 0.12); }
    return [q.x + x * q.s * q.dir, q.y + y * q.s, q.z, grey(v)];
  }]));
}

export function diamonds() {
  const parts = [], levels = [0.78, 0.27, -0.24, -0.75], G = 40;
  for (const [n, y] of levels.entries()) {
    parts.push([10, (r) => { const gx = Math.floor(r() * (G + 1)) / G * 2 - 1, gz = Math.floor(r() * (G + 1)) / G * 2 - 1, d = Math.max(Math.abs(gx), Math.abs(gz)), v = 0.3 + 0.7 * Math.sin(d * 9 - n * 1.7) ** 2; return [gx * 0.72 + gauss(r) * 0.006, y + gauss(r) * 0.004, gz * 0.72 + gauss(r) * 0.006, dim(ramp(['#ffe3c4', '#ff9a56', '#d9572f', '#7a2a18'], d * 0.8 + (r() - 0.5) * 0.2), v)]; }]);
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) parts.push(line([a[0] * 0.75, y, a[1] * 0.75], [b[0] * 0.75, y, b[1] * 0.75], '#ffb27a', 0.006, 0.7));
    if (n < 3) for (let k = 0; k < 26; k++) { const x = Math.sin(k * 12.9) * 0.68, z = Math.sin(k * 78.2) * 0.68; parts.push(line([x, y, z], [x, levels[n + 1], z], (t) => dim('#ff8a4a', 0.7 - t * 0.45), 0.003, 0.35)); }
  }
  parts.push(ball([0, 1.02, 0], 0.04, '#ffffff', 0.4), line([0, 1.02, 0], [0, -0.75, 0], '#ffd9b8', 0.006, 1));
  return compose(120000, { size: 1.25, alpha: 0.8, tilt: 0.38, home: 0.785, sway: 0.4, level: 0.5, kind: 2, fit: 0.9, facts: [['layers', 4]], notes: levels.map((y, i) => ({ t: `layer ${i + 1}/4`, at: [0.75, y, i % 2 ? 0.75 : -0.75] })) }, 51, parts);
}

export function cubes() {
  const r0 = seeded(52), solid = [], parts = [], h = 0.098, step = 0.212;
  const quad = (v, ...q) => { for (const k of [0, 1, 2, 0, 2, 3]) solid.push(...q[k], v, 0); }; let count = 0;
  for (let gx = -3; gx <= 3; gx++) for (let gy = -2; gy <= 2; gy++) for (let gz = -3; gz <= 3; gz++) {
    if (Math.abs(gx) * 0.8 + Math.abs(gy) * 1.05 + Math.abs(gz) * 0.8 > 3.1 + r0() * 1.5) continue;
    const c = [gx * step, gy * step, gz * step], x0 = c[0] - h, x1 = c[0] + h, y0 = c[1] - h, y1 = c[1] + h, z0 = c[2] - h, z1 = c[2] + h, v = 0.8 + r0() * 0.2; count++;
    quad(v, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]); quad(v * 0.68, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); quad(v * 0.44, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); quad(v * 0.44, [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]); quad(v * 0.3, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
    for (const [a, b] of [[[x0, y1, z1], [x1, y1, z1]], [[x1, y1, z0], [x1, y1, z1]], [[x0, y1, z0], [x1, y1, z0]], [[x0, y1, z0], [x0, y1, z1]], [[x1, y0, z1], [x1, y1, z1]], [[x0, y0, z1], [x0, y1, z1]]]) parts.push(line(a, b, '#8a5038', 0.001));
  }
  const f = compose(70000, { size: 1.2, alpha: 0.9, tilt: 0.55, home: 0.7, sway: 0.5, level: 0.7, fit: 1.12, tint: [0.96, 0.6, 0.42], facts: [['blocks', count]], notes: [{ t: 'block / a', at: [0.21, 0.52, 0.2] }, { t: 'block / b', at: [-0.5, 0.1, 0.4] }] }, 52, parts);
  f.solid = new Float32Array(solid); return f;
}

export function tesseract() {
  const parts = [], corners = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]), size = (s) => corners.map((c) => c.map((v) => v * s)), outer = size(0.72), inner = size(0.36);
  const edges = corners.flatMap((_, i) => [1, 2, 4].filter((b) => !(i & b)).map((b) => [i, i | b]));
  for (const [a, b] of edges) parts.push(line(outer[a], outer[b], (t, r) => dim('#ff9a3d', 0.6 + r() * 0.6), 0.01, 2), line(inner[a], inner[b], '#ffffff', 0.007, 2.2));
  corners.forEach((_, i) => { parts.push(line(outer[i], inner[i], (t) => mix('#ff9a3d', '#b9a9ff', t), 0.006, 1.6), ball(outer[i], 0.03, '#ffe2c0', 0.35), ball(inner[i], 0.025, '#ffffff', 0.35)); });
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const p = -0.27 + a * 0.18, q = -0.27 + b * 0.18; for (const [s, e] of [[[p, q, -0.27], [p, q, 0.27]], [[p, -0.27, q], [p, 0.27, q]], [[-0.27, p, q], [0.27, p, q]]]) parts.push(line(s, e, mix('#6a5cff', '#c9c4ff', b / 3), 0.003, 0.8)); }
  return compose(75000, { size: 1.25, alpha: 0.85, tilt: 0.3, fit: 1.12, level: 0.3, facts: [['corners', 16], ['edges', 32]], notes: [{ t: 'outer cell', at: outer[7] }, { t: 'inner cell', at: inner[0] }] }, 53, parts);
}

export function arcs() {
  const parts = [], base = -0.62, at = (i) => -1.7 + i * 0.2, tones = ['#5a1f1a', '#a8342a', '#ff5a3c', '#ff9a56', '#ffe0b8', '#ffffff'];
  for (let i = 0; i < 18; i++) for (let j = i + 2; j < 18; j += 1 + ((i + j) % 3)) { const c = (at(i) + at(j)) / 2, w = (at(j) - at(i)) / 2, tall = Math.min(1.5, w * 1.05), tone = ramp(tones, (j - i) / 15); if ((i * 7 + j * 3) % 4 === 0) continue; parts.push([w * 1.6, (r) => { const a = r() * Math.PI; return [c + Math.cos(a) * w + (r() - 0.5) * 0.004, base + Math.sin(a) * tall + (r() - 0.5) * 0.004, ((i + j) % 5 - 2) * 0.06, dim(tone, 0.55 + r() * 0.6)]; }]); }
  for (let i = 0; i < 18; i++) parts.push(line([at(i), base, 0], [at(i), base - 0.05 - 0.22 * Math.abs(Math.sin(i * 2.3)), 0], '#ffb27a', 0.02, 4), ball([at(i), base, 0], 0.016, '#ffffff', 0.12));
  parts.push(line([-2, base, 0], [2, base, 0], '#8a4a38', 0.004, 1.2));
  return compose(80000, { size: 1.25, alpha: 0.85, tilt: 0.05, sway: 0.2, level: 1, kind: 2, facts: [['stops', 18]] }, 54, parts);
}

export function fan() {
  return compose(26000, { size: 1.7, alpha: 0.6, tilt: 0.08, sway: 0.22, level: 0.8, kind: 4, fit: 1.08, facts: [['rows', 74], ['columns', 120]] }, 55, [[1, (r) => {
    const u = Math.floor(Math.sqrt(r()) * 120) / 120, v = Math.floor(r() * 74) / 73, lift = u ** 1.7; return [-1.45 + u * 3 + (r() - 0.5) * 0.004, -0.95 + lift * (0.42 + v * 1.6) + (r() - 0.5) * 0.004, (v - 0.5) * u * 0.9, dim(ramp(['#4a3fe0', '#8f80ff', '#f4f1ff', '#ffe0a8', '#ff9a3d', '#e0572f'], v), 0.35 + 0.65 * Math.abs(Math.sin(u * 26 + v * 9)))];
  }]]);
}

export function ribbon() {
  return compose(170000, { size: 1.35, alpha: 0.75, tilt: 0.02, sway: 0.14, level: 1, kind: 4, fit: 1.1, facts: [['bands', 5]] }, 56, [[1, (r) => {
    const s = r() ** 0.8, w = r(), loose = w > 0.8 ? gauss(r) * 0.16 * s : 0, end = -0.05 + w * 1.05 + loose; return [-1.9 + (end + 1.9) * (1 - (1 - s) ** 2.7), -0.86 + 2.05 * s ** 3 + w * 0.05 * (1 - s), (w - 0.5) * 0.25, dim(ramp(['#7a3a12', '#ff9a2e', '#ffc65a', '#ff7d4a', '#f7efe6', '#8f80ff', '#5a4dff'], w), 0.35 + 0.7 * r() * (0.6 + 0.4 * Math.sin(w * 90)))];
  }], [0.12, (r) => { const row = Math.floor(r() * 9); return r() < 0.5 ? [(r() * 2 - 1) * 1.8, -0.9 + row * 0.24, -0.2, '#2f2620'] : [-1.6 + row * 0.4, -0.95 + r() * 2, -0.2, '#2f2620']; }]]);
}

const RAINBOW = ['#ff5a5a', '#ff9d3c', '#ffe14a', '#7de86a', '#45d6c8', '#5a8cff', '#c56bff', '#ff6bb8'];
export function lightTree() {
  const parts = [], hubs = [[0, 0.98, 0], [0.95, 0.72, 0.1], [-1, 0.66, 0.1]], nodes = Array.from({ length: 11 }, (_, i) => [-1.6 + i * 0.32, -0.02 - 0.05 * Math.cos(i), (i % 2) * 0.24 - 0.12]);
  hubs.forEach((h, n) => { parts.push(ball(h, 0.055, '#ffffff', 1.4)); nodes.forEach((p, i) => { if (n && Math.abs(p[0] - h[0]) > 0.95) return; const c = ramp(RAINBOW, (i + n * 2) / 12); for (let k = 0; k < 3; k++) parts.push(curve([h, [h[0], h[1] - 0.5, h[2]], [p[0] * 0.8 + h[0] * 0.2, 0.28, p[2]], p], (t, r) => mix('#ffffff', `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`, Math.min(1, 0.35 + r())), 0.012 + k * 0.014, 1.5 / (k + 1))); }); });
  nodes.forEach((p, i) => { parts.push(ball(p, 0.028, '#ffffff', 0.4), line(p, [p[0], -0.68, p[2]], dim(ramp(RAINBOW, i / 11), 0.7), 0.004, 0.8), line([p[0] - 0.12, p[1] - 0.12, p[2]], [p[0] + 0.12, p[1] - 0.12, p[2]], '#b9c4b0', 0.004, 1.4), line([p[0] - 0.12, p[1] - 0.28, p[2]], [p[0] + 0.12, p[1] - 0.28, p[2]], '#5f6a58', 0.004, 1.4)); });
  parts.push([22, (r) => { const x = (r() * 2 - 1) * 1.8, z = (r() * 2 - 1) * 0.9, near = Math.min(...nodes.map((p) => Math.hypot(p[0] - x, (p[2] - z) * 0.7))), spark = r() ** 5; return [x, -0.72 + Math.sin(x * 9 + z * 5) * 0.012, z, dim(ramp(RAINBOW, (x + 1.8) / 3.6), 0.12 + spark * 1.1 + Math.exp(-near * 9) * 0.55)]; }]);
  return compose(160000, { size: 1.25, alpha: 0.7, tilt: 0.28, sway: 0.3, level: 0.8, kind: 2, fit: 1.05, facts: [['lights', hubs.length], ['branches', nodes.length]] }, 57, parts);
}

// Boxes hold real names from the project: agents, to-dos and files
export function wires(state, files) {
  const r0 = seeded(58), parts = [], { board } = state.project, tint = ['#5b4bd6', '#1f7f9d', '#c9425a', '#c98a35', '#4f9d4a', '#1f8f86'];
  const names = [...state.agents.map((a) => ['agent', a.name]), ...board.items.slice(-3).map((i) => [i.status, i.text]), ...files.slice(0, 3).map((f) => ['file', f.split('/').at(-1)]), ['shared', 'project board'], ['shared', 'chat history'], ['shared', 'reviews'], ['shared', 'usage']].slice(0, 10);
  const spots = [[-1.05, 0.72], [0.12, 0.84], [1.1, 0.6], [-0.42, 0.34], [0.72, 0.14], [-1.12, -0.06], [0.02, -0.2], [1.12, -0.36], [-0.72, -0.56], [0.4, -0.7]], boxes = names.map(([kind, name], i) => ({ kind, name, color: tint[i % 6], at: [...spots[i], 0] }));
  for (let i = 0; i < 260; i++) { const a = [(r0() * 2 - 1) * 2, (r0() * 2 - 1) * 1.05, 0], b = [a[0] + (r0() - 0.5) * 1.6, a[1] + (r0() - 0.5) * 1.2, 0]; parts.push(curve([a, [a[0] + 0.3, a[1], 0], [b[0] - 0.3, b[1], 0], b], grey(0.1 + r0() * 0.28), 0.002, 0.5)); if (i % 4 === 0) parts.push(line(a, [a[0] + 0.05, a[1] + (r0() - 0.5) * 0.08, 0], '#e9fff8', 0.006, 9)); }
  boxes.forEach((a, i) => { for (const j of [i + 1, i + 3, i + 4]) { const b = boxes[j]; if (!b) continue; const c = ['#d8ff9a', '#ff8a7a', '#8fe8ff', '#fff3c4'][(i + j) % 4]; for (let k = 0; k < 4; k++) { const o = (k - 1.5) * 0.022; parts.push(curve([[a.at[0] + o, a.at[1], 0], [a.at[0] + o, a.at[1] - 0.4, 0], [b.at[0] + o, b.at[1] + 0.4, 0], [b.at[0] + o, b.at[1], 0]], (t, r) => dim(c, 0.45 + r() * 0.6), 0.005, 1.1)); } } });
  return compose(110000, { size: 1.2, alpha: 0.8, tilt: 0, flat: true, kind: 2, fit: 1, boxed: boxes, facts: [['boxes', boxes.length], ['files', files.length]] }, 58, parts);
}

export function goldTree() {
  const r0 = seeded(59), parts = [], blob = (c, w, h, n, tones) => { for (let i = 0; i < n; i++) { const a = r0() * TAU, d = Math.sqrt(r0()), z = (r0() - 0.5) * 0.9; parts.push(ball([c[0] + Math.cos(a) * d * w, c[1] + Math.sin(a) * d * h, z], 0.03 + r0() * 0.075, dim(ramp(tones, r0()), 0.35 + r0() * 0.6), 0.6 + r0())); } };
  const coral = ['#7a3a2a', '#c9694c', '#f0a084', '#ffd9c6'], gold = ['#8a6a1f', '#f5c451', '#fff0b8'];
  blob([-0.95, -0.3, 0], 0.72, 0.42, 95, coral); blob([0.32, -0.58, 0], 0.85, 0.36, 105, coral); blob([-0.25, -0.86, 0], 0.9, 0.2, 40, coral);
  for (let i = 0; i < 95; i++) { const a = 0.5 + r0() * 2.2, d = 0.2 + r0() * 0.62, end = [0.42 + Math.cos(a) * d * 0.85, 0.12 + Math.sin(a) * d * 1.25, (r0() - 0.5) * 0.5]; parts.push(curve([[0.42, 0.12, 0], [0.42, 0.35, 0], [end[0], end[1] - 0.2, end[2]], end], (t, r) => dim('#f5c451', 0.25 + t * 0.7), 0.003, 1.1), ball(end, 0.012 + r0() * 0.03, gold[1 + (i % 2)], 0.35)); }
  for (let i = 0; i < 46; i++) { const a = r0() * TAU; parts.push(line([0.75, 0.1, 0.1], [0.75 + Math.cos(a) * 0.22, 0.1 + Math.sin(a) * 0.22, 0.1], (t) => dim('#ffe9a0', 1 - t), 0.002, 0.9)); const p = [(r0() * 2 - 1) * 1.1, -0.3 - r0() * 0.5, 0]; parts.push(line([0.42, 0.12, 0], p, (t) => dim('#c9a04a', 0.5 - t * 0.35), 0.002, 0.3)); }
  parts.push(ball([0.75, 0.1, 0.1], 0.05, '#fff6d6', 2), line([-1.9, 0.1, 0.1], [1.9, 0.1, 0.1], '#f5c451', 0.004, 1.2));
  return compose(150000, { size: 1.35, alpha: 0.62, tilt: 0.08, sway: 0.4, level: 0.4, fit: 1.05, facts: [['clusters', 240]], notes: [{ t: 'root', at: [0.75, 0.1, 0.1] }, { t: 'canopy', at: [0.3, 0.75, 0] }, { t: 'soil', at: [-0.95, -0.3, 0] }] }, 59, parts);
}

export function pillars() {
  const r0 = seeded(60), parts = [], tones = ['#ffffff', '#ffb8dc', '#ff4fa3', '#9d8cff', '#5ad1ff'];
  for (const [n, x] of [-1.55, -0.78, 0, 0.78, 1.55].entries()) for (let k = 0; k < 34; k++) { const a = r0() * 9, w = 0.02 + r0() * 0.07, c = tones[(k + n) % 5], v = 0.35 + r0() * 0.7; parts.push([1.3, (r) => { const y = (r() * 2 - 1) * 1.15; return [x + Math.sin(y * 3.1 + a) * w + Math.sin(y * 9 + a * 2) * w * 0.45 + Math.sin(y * 31 + a) * 0.006, y, Math.cos(y * 4 + a) * w, dim(c, v * (0.5 + 0.5 * Math.abs(Math.sin(y * 5 + a))))]; }]); }
  for (const x of [-1.42, -0.65, 0.13, 0.91]) parts.push(script(x, x + 0.52, -1.1, 1.1, 40, '#b9a4d6', 26, -0.1));
  for (const [x, y, w] of [[-1.95, 0.25, 0.75], [-0.2, 0.34, 0.6], [0.6, 0.02, 0.9]]) { const h = 0.11; for (const [a, b] of [[[x, y], [x + w, y]], [[x, y - h], [x + w, y - h]], [[x, y - h], [x, y]], [[x + w, y - h], [x + w, y]]]) parts.push(line([...a, 0.12], [...b, 0.12], '#ff3f9d', 0.02, 14)); }
  return compose(150000, { size: 1.2, alpha: 0.75, tilt: 0, sway: 0.2, level: 1, kind: 2, fit: 1.02, facts: [['pillars', 5], ['strands', 170]] }, 60, parts);
}

// The screen turns white and back while this one is showing
export function wave() {
  const mid = (y) => -0.55 + 1.75 * Math.max(0, (1.1 - y) / 2.2) ** 2.3;
  return compose(170000, { size: 1.5, alpha: 0.95, tilt: 0, sway: 0.08, level: 1, kind: 4, fit: 1.05, flip: true, facts: [['bands', 4]], notes: [{ t: 'gate / a', at: [mid(0.5) + 0.3, 0.5, 0] }, { t: 'gate / b', at: [mid(-0.2) + 0.12, -0.2, 0] }] }, 61, [
    [0.62, (r) => { const y = (r() * 2 - 1) * 1.12, u = r(), shade = Math.abs(Math.sin(u * Math.PI * 4)) ** 0.7 * (0.55 + 0.45 * Math.sin(y * 5 + u * 9)); return [mid(y) + u * 0.62 * (1 - Math.max(0, -y) * 0.45), y, 0, grey(Math.min(1, 0.05 + shade * (0.55 + r() * 0.55)))]; }],
    [0.5, (r) => { const y = (r() * 2 - 1) * 1.12, d = r() ** 1.4 * 2.7; return [mid(y) - 0.03 - d, y, 0, grey(r() < 0.45 ? 0.95 : 0.3 * r())]; }]]);
}

export function mobius() {
  const f = blank(130000, { size: 1.05, alpha: 0.6, tilt: 0.75, fit: 1.22, level: 0.2, facts: [['sides', 1], ['edges', 1]] }), r = seeded(62);
  for (let i = 0; i < f.n; i++) {
    const cross = i % 5 === 0, u = cross ? Math.floor(r() * 150) / 150 * TAU : r() * TAU, v = cross ? r() * 2 - 1 : Math.floor(r() * 40) / 19.5 - 1, R = 0.74 * (1 + 0.13 * Math.cos(3 * u)), w = 0.36 * v, e = R + w * Math.cos(u * 1.5);
    f.set(i, Math.cos(u) * e, w * Math.sin(u * 1.5) + 0.07 * Math.sin(3 * u), Math.sin(u) * e, dim(ramp(['#1f6f86', '#3fd0c0', '#d6fff4', '#3fd0c0', '#4a7dff'], (v + 1) / 2), cross ? 0.45 : 0.55 + r() * 0.5));
  }
  return f;
}

export function earth() {
  const f = blank(120000, { size: 1.75, alpha: 1, tilt: 0.12, level: 0.25, fit: 1.05, facts: [['stars', '12,000']] }), r = seeded(63), R = 1.72, cy = -1.72, solid = [];
  const land = (a, u) => Math.sin(a * 2 + 0.5) * Math.cos(u * 4) + 0.6 * Math.sin(a * 5 + u * 7) + 0.4 * Math.sin(a * 11 - u * 13) + 0.2 * Math.sin(a * 23 + u * 29), cloud = (a, u) => Math.sin(a * 3 + u * 11 + 2 * Math.sin(u * 5)) + 0.6 * Math.sin(a * 9 - u * 17) + 0.4 * Math.sin(a * 27 + u * 31);
  for (let i = 0; i < f.n; i++) {
    if (i % 10 === 0) { f.set(i, (r() * 2 - 1) * 2.4, r() * 2.4 - 1.1, -1.9 - r() * 0.3, grey(0.15 + r() ** 3)); continue; }
    const u = r() * 1.15 - 0.15, a = r() * TAU, k = Math.sqrt(Math.max(0, 1 - u * u)), haze = i % 10 === 1, d = haze ? R * (1.004 + r() ** 2 * 0.05) : R, l = land(a, u), c = cloud(a, u);
    f.set(i, Math.cos(a) * k * d, cy + u * d, Math.sin(a) * k * d, haze ? dim('#7fc0ff', 0.75) : c > 0.95 ? dim('#ffffff', 0.45 + r() * 0.5) : l > 0.55 ? dim(mix('#3f7a4f', '#b9a56b', r()), 0.5 + r() * 0.4) : dim(mix('#1748c0', '#4f9cff', r()), 0.5 + r() * 0.6));
  }
  for (let i = 0; i < 64; i++) for (let j = 0; j < 20; j++) { const q = (m, n) => { const a = (m / 64) * TAU, b = (n / 20) * (Math.PI / 2); return [Math.cos(a) * Math.cos(b) * R * 0.992, cy + Math.sin(b) * R * 0.992, Math.sin(a) * Math.cos(b) * R * 0.992, 0, 0]; }; solid.push(...q(i, j), ...q(i + 1, j), ...q(i + 1, j + 1), ...q(i, j), ...q(i + 1, j + 1), ...q(i, j + 1)); }
  f.solid = new Float32Array(solid); return f;
}

// Your phone, GitHub and this computer. The boxes are real tasks: waiting in the middle, being worked on at the right, on their way back at the left.
export function duet(tasks) {
  const parts = [], teal = '#5fe3d0', coral = '#ff9a78', box = (x, y, w, h, c, weight) => { for (const [a, b] of [[[x - w, y - h], [x + w, y - h]], [[x + w, y - h], [x + w, y + h]], [[x + w, y + h], [x - w, y + h]], [[x - w, y + h], [x - w, y - h]]]) parts.push(line([...a, 0], [...b, 0], c, 0.012, weight)); };
  box(-1.5, -0.12, 0.23, 0.46, '#e9fffb', 5); box(-1.5, -0.12, 0.2, 0.4, '#2f8f86', 2); parts.push(line([-1.55, 0.31, 0], [-1.45, 0.31, 0], '#ffffff', 0.008, 5), script(-1.66, -1.34, -0.46, 0.2, 12, teal, 9));
  box(1.45, -0.02, 0.44, 0.31, '#ffe9df', 5); box(1.45, -0.02, 0.41, 0.28, '#8a4a38', 2); parts.push(line([1.45, -0.33, 0], [1.45, -0.5, 0], '#ffe9df', 0.05, 8), line([1.24, -0.51, 0], [1.66, -0.51, 0], '#ffe9df', 0.018, 8), script(1.07, 1.83, -0.27, 0.23, 11, '#ffc4ae', 8));
  // A cloud made of rings
  for (const [x, y, d] of [[-0.24, 0.66, 0.15], [0, 0.75, 0.22], [0.24, 0.67, 0.16]]) parts.push([d * 7, (r) => { const a = r() * TAU, q = r() < 0.5 ? 1 : Math.sqrt(r()); return [x + Math.cos(a) * d * q, Math.max(0.54, y + Math.sin(a) * d * q), gauss(r) * 0.06, dim('#ffffff', q === 1 ? 0.9 : 0.35)]; }]);
  const flow = (p, c) => { for (let k = 0; k < 9; k++) { const o = (k - 4) * 0.012; parts.push(curve(p.map(([x, y]) => [x, y + o, o * 2]), (t, r) => dim(c, 0.35 + r() * 0.75), 0.006, 1.6)); } };
  flow([[-1.24, 0.1], [-0.95, 0.75], [-0.7, 0.72], [-0.4, 0.68]], teal); flow([[0.42, 0.68], [0.7, 0.72], [0.9, 0.75], [1.05, 0.33]], teal); flow([[1.1, -0.4], [0.6, -0.95], [-0.7, -0.95], [-1.24, -0.42]], coral);
  parts.push([5, (r) => { const x = (r() * 2 - 1) * 2.1, z = (r() * 2 - 1) * 0.9; return [x, -0.92 + Math.sin(x * 7 + z * 5) * 0.012, z, dim(mix(teal, coral, (x + 2.1) / 4.2), 0.08 + r() ** 4 * 0.7)]; }]);
  const at = { new: [0, 0.32, '#1f8f86', 'waiting'], working: [1.45, 0.5, '#c9425a', 'working'], finished: [0, -0.62, '#c98a35', 'check it'] }, boxed = [], num = (s) => tasks.filter((t) => t.status === s).length;
  for (const [status, [x, y, color, kind]] of Object.entries(at)) tasks.filter((t) => t.status === status).slice(-3).forEach((t, i) => boxed.push({ kind, name: t.title, color, at: [x, y - (status === 'new' ? i * 0.24 : i * -0.24), 0] }));
  return compose(120000, { size: 1.3, alpha: 0.8, tilt: 0.02, flat: true, kind: 2, fit: 0.76, boxed, notes: [{ t: 'duet', at: [-1.5, 0.36, 0] }, { t: 'github', at: [0.1, 0.96, 0] }, { t: 'this computer', at: [1.86, -0.3, 0] }], facts: [['waiting', num('new')], ['working', num('working')], ['to check', num('finished')]] }, 64, parts);
}

/** The name built out of dots, with the starburst above it. The recordings end on this. */
export function logo(rays) {
  const f = blank(170000, { size: 1.6, alpha: 0.95, tilt: 0.05, bob: 0.03, fit: 1, level: 1, sway: 0.2, kind: 8 }), r = seeded(31), W = 1600, H = 340, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.font = `800 270px ${getComputedStyle(document.documentElement).getPropertyValue('--title') || 'sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('overmind', W / 2, H / 2, W - 60);
  const px = g.getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] > 128, inside = [], edge = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) (on(x - 5, y) && on(x + 5, y) && on(x, y - 5) && on(x, y + 5) ? inside : edge).push([x, y]);
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), white = [255, 255, 255], span = 1.04, colors = ['#ff7a3c', '#ff4f8b', '#a865ff', '#3fc8ff'];
  for (let i = 0; i < f.n; i++) {
    const k = r();
    if (k < 0.72 && edge.length) {
      const rim = r() < 0.45, [x, y] = (rim ? edge : inside)[Math.floor(r() * (rim ? edge : inside).length)], X = ((x + r()) / W * 2 - 1) * span, Y = ((H / 2 - y - r()) / (W / 2)) * span, back = r() < 0.3, z = back ? -r() * 0.07 : 0.02;
      f.set(i, X, Y - 0.12, z, dim(blend(ramp(colors, X / span / 2 + 0.5), white, rim && !back ? 0.5 : 0.05), back ? 0.1 : rim ? 0.42 : 0.17));
    } else if (k < 0.87) {
      const [a, l] = rays[Math.floor(r() * rays.length)], d = Math.sqrt(r()) * l * 0.27, w = (r() * 2 - 1) * 0.019, z = (r() - 0.5) * 0.06;
      f.set(i, Math.cos(a) * d - Math.sin(a) * w, 0.42 - Math.sin(a) * d - Math.cos(a) * w, z, dim(blend([255, 112, 62], [255, 190, 150], r() * 0.4), 0.13 + r() * 0.12));
    } else if (k < 0.95 && edge.length) { const [x, y] = inside[Math.floor(r() * inside.length)], X = (x / W * 2 - 1) * span, down = 0.03 + ((y - 20) / W) * -span * 1.2 + 0.24; f.set(i, X + gauss(r) * 0.004, -0.28 - Math.max(0, down) + gauss(r) * 0.004, 0, dim(ramp(colors, X / span / 2 + 0.5), 0.22 * Math.max(0.05, 1 - down * 3.4))); } // reflection
    else f.set(i, (r() * 2 - 1) * 2.2, (r() * 2 - 1) * 1.9, (r() - 0.5) * 2, dim(ramp(colors, r()), 0.15 + r() * 0.5));
  }
  return f;
}
