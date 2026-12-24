// The big picture in the middle: 2,600 dots that rearrange into different forms.
// Labels, readouts, clusters, the calendar and the network come from the app's records.
// The brain, sphere, attractor and knot are drawn for looks; their readouts describe the drawing itself.
export const COLORS = { claude: '#e07b57', astra: '#8f80ff', practice: '#b9b4aa', user: '#ffffff' };
export const STATUS = { next: '#8f80ff', doing: '#e07b57', done: '#f3eee6' };
export const SAYS = { off: 'Not connected', idle: 'Ready', queued: 'Up next', working: 'Working', waiting: 'Waiting for you' };
export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const GOLD = '#f5c451', CORAL = '#e07b57';
export const count = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString('en-US'));
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const TAU = Math.PI * 2, N = 2600, MONO = '"JetBrains Mono", Consolas, monospace';

/** Fits a canvas to its box and keeps it sharp. */
export function fit(canvas, onSize) {
  const g = canvas.getContext('2d'), view = { g, W: 0, H: 0, d: 1 };
  new ResizeObserver(() => {
    view.d = Math.min(devicePixelRatio || 1, 2);
    view.W = canvas.clientWidth; view.H = canvas.clientHeight;
    canvas.width = view.W * view.d; canvas.height = view.H * view.d;
    g.setTransform(view.d, 0, 0, view.d, 0, 0);
    onSize?.();
  }).observe(canvas);
  return view;
}

/** The coral starburst, given thickness by stacking darker copies behind the front face. */
const RAYS = [[-1.98, 0.98], [-1.45, 0.94], [-0.9, 0.96], [-0.27, 1], [0.2, 0.97], [0.72, 0.9], [1.12, 0.95], [1.66, 1], [2.1, 0.94], [2.6, 0.86], [3.12, 0.95], [3.76, 0.9]];
export function burst(g, cx, cy, r, turn, face = CORAL) {
  const c = Math.cos(turn), depth = Math.sin(turn) * r * 0.24, layers = Math.max(1, Math.ceil(Math.abs(depth) / 1.5));
  g.save(); g.lineCap = 'round'; g.lineWidth = r * 0.17; g.globalAlpha = 1;
  for (let i = 0; i <= layers; i++) {
    const front = i === layers, off = depth * (0.5 - i / layers);
    g.strokeStyle = front ? face : '#94482f'; g.beginPath();
    for (const [a, l] of RAYS) { g.moveTo(cx + off, cy); g.lineTo(cx + off + Math.cos(a) * l * r * c, cy + Math.sin(a) * l * r); }
    g.stroke();
  }
  g.restore();
}

// Repeatable "random" numbers, so a form looks the same each time.
const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const RAMP = Array.from({ length: 12 }, (_, i) => (i < 5 ? mix('#6a5cff', '#f4f1ec', i / 4) : i < 8 ? '#f4f1ec' : mix('#f4f1ec', '#e07b57', (i - 7) / 4)));
const blank = () => ({ p: new Float32Array(N * 3), c: new Array(N).fill('#f4f1ec'), size: 1.7, fit: 1 });

function sphere() {
  const f = { ...blank(), fit: 0.93 }, r = seeded(4);
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, k = Math.sqrt(1 - y * y), a = i * 2.39996 + r() * 0.12;
    f.p.set([Math.cos(a) * k, y, Math.sin(a) * k], i * 3);
    f.c[i] = RAMP[Math.min(11, Math.floor(((1 - y) / 2) * 12))];
  }
  return f;
}

function brain(items) {
  const f = blank(), r = seeded(9);
  for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1, a = r() * TAU, k = Math.sqrt(1 - u * u), part = i / N;
    let x = Math.cos(a) * k, y = u, z = Math.sin(a) * k;
    if (part < 0.8) {
      // Two halves with folds, flat underneath
      const fold = 1 + 0.045 * Math.sin(x * 11 + Math.sin(y * 9) * 2) + 0.035 * Math.sin(z * 13 + y * 7), skin = part < 0.62 ? 1 : 0.55 + r() * 0.42;
      x *= 1.08 * fold * skin; y *= (y < 0 ? 0.52 : 0.72) * fold * skin; z *= 0.7 * fold * skin; z += Math.sign(z) * 0.05;
      y += 0.16 - 0.1 * x * x;
    } else if (part < 0.91) { const s = 0.75 + r() * 0.25; x = -0.62 + x * 0.36 * s; y = -0.44 + y * 0.22 * s; z *= 0.42 * s; }
    else { const down = r(); x = -0.16 - down * 0.12 + Math.cos(a) * (0.17 - down * 0.06); z = Math.sin(a) * (0.17 - down * 0.06); y = -0.3 - down * 0.72; }
    f.p.set([x, y, z], i * 3);
  }
  // Each board item lights up its own patch
  items.slice(-14).forEach((item, n) => {
    const at = ((n * 431 + 77) % 1600) * 3, [x, y, z] = f.p.slice(at, at + 3);
    for (let i = 0; i < N; i++) if ((f.p[i * 3] - x) ** 2 + (f.p[i * 3 + 1] - y) ** 2 + (f.p[i * 3 + 2] - z) ** 2 < 0.035) f.c[i] = item.status === 'done' ? '#c9a27e' : STATUS[item.status];
  });
  return f;
}

const lorenz = (() => {
  const raw = []; let x = 0.1, y = 0, z = 20;
  for (let i = 0; i < 6400; i++) { const h = 0.0085, a = 10 * (y - x), b = x * (28 - z) - y, c = x * y - (8 / 3) * z; x += a * h; y += b * h; z += c * h; if (i >= 400) raw.push([x, y, z]); }
  return raw;
})();
const lorenzAt = ([x, y, z]) => [x / 15, (z - 25) / 25, y / 30];
function attractor() {
  const f = blank(); f.size = 1; f.sway = 0.42; f.fit = 0.86;
  for (let i = 0; i < N; i++) { f.p.set(lorenzAt(lorenz[Math.floor((i / N) * lorenz.length)]), i * 3); f.c[i] = '#8d8580'; }
  f.lines = Array.from({ length: 30 }, (_, n) => ({ color: ['#b9b2aa', '#7a6ee0', '#d08a63', '#8f8a86', '#e0a184'][n % 5], alpha: 0.5, pts: lorenz.slice(n * 200, n * 200 + 201).map(lorenzAt) }));
  return f;
}

const STRANDS = 30;
function knot() {
  const f = { ...blank(), fit: 0.86 }; f.size = 1;
  const at = (t) => [(Math.sin(t) + 2 * Math.sin(2 * t)) / 3, (Math.cos(t) - 2 * Math.cos(2 * t)) / 3, -Math.sin(3 * t) / 2.6];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
  const tube = (t, a) => {
    const p = at(t), q = at(t + 0.01), dir = unit(q.map((n, i) => n - p[i])), n1 = unit(cross(dir, [0, 0, 1])), n2 = cross(dir, n1), r = 0.25;
    return p.map((n, i) => n + (n1[i] * Math.cos(a) + n2[i] * Math.sin(a)) * r);
  };
  f.lines = Array.from({ length: STRANDS }, (_, s) => ({ color: mix(s < STRANDS / 2 ? '#7466ff' : '#f4f1ec', s < STRANDS / 2 ? '#f4f1ec' : '#e07b57', (s % (STRANDS / 2)) / (STRANDS / 2)), alpha: 0.42, pts: Array.from({ length: 181 }, (_, i) => { const t = (i / 180) * TAU; return tube(t, (s / STRANDS) * TAU + t * 2); }) }));
  for (let i = 0; i < N; i++) { const l = f.lines[i % STRANDS]; f.p.set(l.pts[Math.floor((i / N) * 180)], i * 3); f.c[i] = l.color; }
  f.marks = [0, 1, 2].map((k) => at((k * TAU) / 3 + 0.55));
  return f;
}

// One cluster for every file. Files an agent changed sit in the middle in coral.
function clusters(files, touched) {
  const f = { ...blank(), fit: 0.88 }, r = seeded(21), list = files.slice(0, 160).sort((a, b) => touched.has(b) - touched.has(a));
  const folders = [...new Set(list.map((p) => p.split('/').slice(0, -1).join('/')))], warm = ['#f4b65a', '#f4f1ec', '#d9c06a', '#9b958c', '#f09a5b', '#8f80ff', '#c9beb0'];
  const n = Math.max(1, list.length), space = 1.02 / Math.sqrt(n + 0.6);
  f.flat = true; f.size = 1.5; f.spots = [];
  for (let i = 0; i < N; i++) {
    const k = i % n, a = k * 2.39996, d = Math.sqrt(k + 0.3) * space, mine = touched.has(list[k]), s = space * (mine ? 0.86 : 0.7) * Math.sqrt(r()), b = r() * TAU;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    f.p.set([x + Math.cos(b) * s, y + Math.sin(b) * s, (r() - 0.5) * space], i * 3);
    f.c[i] = !list.length ? '#3a3632' : mine ? CORAL : warm[folders.indexOf(list[k].split('/').slice(0, -1).join('/')) % warm.length];
    if (i < n && list.length) f.spots[k] = { name: list[k], at: [x, y, 0], mine };
  }
  f.folders = folders.length;
  return f;
}

// This year, a quarter on each row. A day lights up when tokens were used in this app.
function calendar(days) {
  const f = { ...blank(), fit: 0.76 }, year = new Date().getFullYear(), first = new Date(year, 0, 1), length = Math.round((new Date(year + 1, 0, 1) - first) / 864e5), today = dayKey(new Date());
  const sums = Array.from({ length }, (_, i) => Object.values(days[dayKey(new Date(year, 0, 1 + i))] ?? {}).reduce((t, u) => t + u.input + u.output + u.cacheRead + u.cacheWrite, 0)), top = Math.max(...sums, 1);
  f.flat = true; f.size = 2; f.labels = []; f.boxes = [0, 1, 2, 3].map((q) => 0.98 - q * 0.52); f.active = sums.filter(Boolean).length; f.total = sums.reduce((a, b) => a + b, 0);
  const r = seeded(5);
  for (let i = 0; i < N; i++) {
    const d = i % length, date = new Date(year, 0, 1 + d), q = Math.floor(date.getMonth() / 3), start = new Date(year, q * 3, 1), n = Math.round((date - start) / 864e5) + ((start.getDay() + 6) % 7);
    const x = -1.12 + (Math.floor(n / 7) + 0.5) * (2.24 / 14), y = f.boxes[q] - 0.07 - (n % 7) * 0.05, s = sums[d] ? 0.012 + 0.02 * Math.sqrt(sums[d] / top) : 0.004;
    f.p.set([x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s * 2, 0], i * 3);
    f.c[i] = dayKey(date) === today ? '#ffffff' : sums[d] ? mix('#c9a27e', CORAL, sums[d] / top) : '#857d74';
    if (i < length && date.getDate() === 1) f.labels.push({ text: date.toLocaleDateString('en-US', { month: 'short' }), at: [x, f.boxes[q] + 0.03, 0] });
    if (i < length && dayKey(date) === today) f.today = [x, y, 0];
  }
  return f;
}

// What agents share: everything on the left feeds the board, and every agent reads the board.
function layers(state, files) {
  const f = blank(), { project, agents } = state;
  f.flat = true; f.size = 2.2; f.wide = true;
  f.inputs = [...project.board.decisions.map((d) => d.text), ...project.board.items.map((i) => i.text), ...files, 'project board', 'decisions', 'chat history', 'reviews', 'usage'].slice(0, 26);
  f.agents = agents;
  const row = (i, n, h) => (n < 2 ? 0 : h - (i / (n - 1)) * h * 2);
  f.left = f.inputs.map((_, i) => [-0.72, row(i, f.inputs.length, Math.min(0.62, f.inputs.length * 0.045)), 0]);
  f.mid = Array.from({ length: 38 }, (_, i) => [0, row(i, 38, 0.84), 0]);
  f.right = agents.flatMap((a, k) => Array.from({ length: 7 }, (_, i) => [0.74, row(k, agents.length, 0.42) + row(i, 7, 0.1), 0]));
  const all = [...f.left, ...f.mid, ...f.right];
  for (let i = 0; i < N; i++) { f.p.set(all[i % all.length], i * 3); f.c[i] = '#ffffff'; }
  f.links = f.left.length * f.mid.length + f.mid.length * f.right.length;
  return f;
}

export const FORMS = {
  brain: ['Brain', 'SECOND BRAIN'], sphere: ['Sphere', 'SHAPE OF A THOUGHT'], attractor: ['Orbit', 'CHAOTIC REASONING'],
  knot: ['Knot', 'TREFOIL MANIFOLD'], layers: ['Network', 'SHARED CONTEXT'], clusters: ['Files', 'FILE CLUSTERS'], calendar: ['Calendar', 'TOKEN CALENDAR'],
};

export function createStage(canvas) {
  const view = fit(canvas, () => { cache = null; if (form?.wide) rebuild(name, false); if (still.matches) draw(0); });
  const { g } = view, options = { labels: true, spin: true };
  let state = null, files = [], cpu = 0, name = 'brain', form = brain([]), prev = form, morph = 1, turn = 0.35, clock = 0, heat = 0, head = 0, last = 0, fps = 0, cache = null, tags = [], sparks = [], margin = 0;
  const sig = {};

  const make = { brain: () => brain(state?.project.board.items ?? []), sphere, attractor, knot, clusters: () => clusters(files, touched()), calendar: () => calendar(state?.usage.days ?? {}), layers: () => layers(state, files) };
  const touched = () => new Set(Object.values(state?.project.rooms ?? {}).flat().flatMap((m) => m.files ?? []).map((p) => p.replaceAll('\\', '/')));

  function draw(dt) {
    const { W, H } = view;
    if (!W || !H || !state) return;
    clock += dt; morph = still.matches ? 1 : Math.min(1, morph + dt / 1.5);
    const ease = morph * morph * (3 - 2 * morph), busy = state.agents.some((a) => a.status === 'working'), waiting = state.agents.some((a) => a.status === 'waiting');
    heat += ((busy ? 1 : waiting ? 0.4 : 0) - heat) * Math.min(1, dt * 2.5);
    if (form.flat || form.sway) { const home = Math.round(turn / TAU) * TAU; turn += (home + (form.wide ? 0 : Math.sin(clock * 0.4) * (form.sway ?? 0.16) * options.spin) - turn) * Math.min(1, dt * 3 + (still.matches ? 1 : 0)); }
    else if (options.spin) turn += dt * (0.22 + heat * 0.5);

    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * (W < 480 ? 0.54 : 0.49), S = Math.min(W * 0.4, H * 0.41) * (form.wide ? 1 : prev.fit + (form.fit - prev.fit) * ease), tilt = form.flat ? 0 : 0.16 + Math.sin(clock * 0.21) * 0.06;
    const s = Math.sin(turn), c = Math.cos(turn), st = Math.sin(tilt), ct = Math.cos(tilt);
    const at = ([x, y, z]) => { const X = x * c - z * s, Z = x * s + z * c; return [cx + X * S, cy - (y * ct - Z * st) * S, y * st + Z * ct]; };
    const P = new Float32Array(N * 3);

    if (form.lines) for (const line of form.lines) {
      g.strokeStyle = line.color; g.globalAlpha = line.alpha * ease * ease; g.lineWidth = 0.9; g.beginPath();
      line.pts.forEach((p, i) => { const q = at(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke();
    }
    if (form.links) network(cx, cy, S, ease);
    if (form.boxes) {
      g.strokeStyle = '#3a3632'; g.lineWidth = 1; g.globalAlpha = ease;
      for (const y of form.boxes) { const a = at([-1.14, y, 0]), b = at([1.14, y - 0.42, 0]); g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
      for (const l of form.labels) { const q = at(l.at); label(l.text, q[0], q[1], '#8f8981'); }
    }

    // The dots
    const jitter = heat * 0.02;
    let color = '';
    for (let i = 0; i < N; i++) {
      const j = i * 3, wob = jitter ? Math.sin(i * 12.9 + clock * 9) * jitter : 0, k = 1 + wob;
      const x = (prev.p[j] + (form.p[j] - prev.p[j]) * ease) * k, y = (prev.p[j + 1] + (form.p[j + 1] - prev.p[j + 1]) * ease) * k, z = (prev.p[j + 2] + (form.p[j + 2] - prev.p[j + 2]) * ease) * k;
      const swirl = Math.sin(morph * Math.PI) * 0.22 * Math.sin(i * 1.7), X = x * c - z * s, Z = x * s + z * c;
      const px = P[j] = cx + (X + swirl) * S, py = P[j + 1] = cy - (y * ct - Z * st + swirl * Math.cos(i)) * S, pz = P[j + 2] = y * st + Z * ct;
      const next = (ease < 0.5 ? prev : form).c[i]; if (next !== color) g.fillStyle = color = next;
      g.globalAlpha = form.lines ? 0.5 - ease * 0.3 : form.flat ? 0.95 : Math.max(0.14, Math.min(1, 0.58 + pz * 0.5));
      const d = form.size * (form.flat || form.lines ? 1 : 0.95 + pz * 0.35);
      g.fillRect(px - d / 2, py - d / 2, d, d);
    }
    if (name === 'attractor') comet(at, ease, dt);
    if (name === 'brain' && W > 620 && H > 420) scopes(W, H, ease); else margin = 0;

    ruler(W, H);
    if (options.labels && ease > 0.6) {
      if (name === 'knot') form.marks.forEach((m, i) => { const q = at(m); note(`crossing ${i + 1}/3`, q[0], q[1], i % 2 ? -1 : 1); });
      if (name === 'clusters') form.spots.slice(0, 40).filter((q, i) => q?.mine || i % 13 === 4).slice(0, 5).forEach((q, i) => { const b = at(q.at); note(q.name.split('/').at(-1), b[0], b[1], i % 2 ? -1 : 1); });
      if (name === 'calendar' && form.today) { const q = at(form.today); note('today', q[0], q[1], -1); }
      if (name === 'brain' || name === 'sphere') callouts(W, H, P, ease);
    }
    if (H > 330 && W > 420 && name !== 'layers') burst(g, 62, H - 164, Math.min(46, H * 0.085), clock * 0.9);

    sparks = sparks.filter((k) => (k.t += dt * 1.1) < 1);
    for (const k of sparks) if (k.t > 0) { const j = k.i * 3, t = k.t, e = 1 - (1 - t) ** 2; g.globalAlpha = 1 - t; g.fillStyle = k.color; const d = 3.4; g.fillRect(cx + (P[j] - cx) * (0.2 + e * 1.15) - d / 2, cy + (P[j + 1] - cy) * (0.2 + e * 1.15) - d / 2, d, d); }
    g.globalAlpha = 1;
  }

  function label(text, x, y, color, align = 'left', size = 10.5) { g.font = `500 ${size}px ${MONO}`; g.textAlign = align; g.fillStyle = color; g.fillText(text, x, y); }
  const trim = (text, width) => { g.font = `500 11px ${MONO}`; let t = String(text).replace(/\s+/g, ' '); if (g.measureText(t).width <= width) return t; while (t && g.measureText(`${t}…`).width > width) t = t.slice(0, -1); return `${t}…`; };

  // An outlined tag with an elbow line to a small ring
  function note(text, x, y, dir) {
    const t = trim(text, 200), w = g.measureText(t).width + 12, bx = Math.max(6, Math.min(view.W - w - 6, dir > 0 ? x + 34 : x - 34 - w)), by = y - 30;
    g.globalAlpha = 0.9; g.strokeStyle = CORAL; g.lineWidth = 1;
    g.beginPath(); g.arc(x, y, 5, 0, TAU); g.moveTo(x + dir * 4, y - 4); g.lineTo(x + dir * 20, by + 9); g.lineTo(dir > 0 ? bx : bx + w, by + 9); g.stroke();
    g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(bx, by, w, 18); g.strokeRect(bx + 0.5, by + 0.5, w - 1, 17);
    label(t, bx + 6, by + 13, '#fff', 'left', 11);
  }

  // Filled tags down both sides, each tied to a dot
  function callouts(W, H, P, ease) {
    const narrow = W < 560, w = narrow ? 116 : 148, top = Math.max(H * 0.24, narrow ? 132 : 0), room = H * 0.44;
    tags.slice(0, narrow ? 4 : 6).forEach((tag, i) => {
      const right = i % 2 === 1, row = Math.floor(i / 2), x = right ? W - w - 16 - margin : 16, y = top + row * (room / 2.4) + (right ? -22 : 0), j = ((i * 617 + 211) % 1500) * 3, px = P[j], py = P[j + 1], side = right ? x : x + w;
      const color = tag.wait ? GOLD : CORAL;
      g.globalAlpha = tag.dim ? 0.45 : 0.95; g.strokeStyle = tag.dim ? '#a8735c' : tag.wait ? GOLD : '#eab49c'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(side, y + 17); g.lineTo(px, py); g.stroke(); g.strokeRect(px - 4.5, py - 4.5, 9, 9);
      g.globalAlpha = ease; g.fillStyle = tag.dim ? '#3a211a' : color; g.fillRect(x, y, w, 18);
      label(trim(tag.text, w - 12), x + 6, y + 13, tag.dim ? '#e9d5cb' : '#160a05', 'left', 11);
    });
  }

  // Three small round windows showing the same brain from other sides
  function scopes(W, H, ease) {
    const r = Math.min(44, H * 0.075); margin = r * 2 + 16;
    [[0, 1], [1.57, 1], [0, 0]].forEach(([a, up], n) => {
      const x = W - r - 22, y = H * 0.36 + n * (r * 2 + 12);
      g.globalAlpha = 0.8 * ease; g.strokeStyle = '#8a5a48'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      g.fillStyle = '#d9d4cb'; g.globalAlpha = 0.7 * ease;
      for (let i = 0; i < N; i += 7) { const j = i * 3, px = form.p[j] * Math.cos(a) - form.p[j + 2] * Math.sin(a), py = up ? form.p[j + 1] : form.p[j + 2]; g.fillRect(x + px * r * 0.76, y - py * r * 0.76, 1, 1); }
    });
  }

  function comet(at, ease, dt) {
    head = (head + dt * 95) % lorenz.length;
    const h = Math.floor(head), trail = lorenz.slice(Math.max(0, h - 105), h + 1).map((p) => at(lorenzAt(p))), end = trail.at(-1);
    if (!end) return;
    g.globalAlpha = ease; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); trail.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    const glow = g.createRadialGradient(end[0], end[1], 0, end[0], end[1], 28); glow.addColorStop(0, 'rgba(255,214,190,1)'); glow.addColorStop(0.25, 'rgba(224,123,87,.7)'); glow.addColorStop(1, 'rgba(224,123,87,0)');
    g.fillStyle = glow; g.fillRect(end[0] - 28, end[1] - 28, 56, 56);
    if (options.labels) note(`state (${lorenz[h].map((n) => n.toFixed(1)).join(', ')})`, end[0], end[1], 1);
  }

  // The threads never change between updates, so they're drawn once and reused.
  function network(cx, cy, S, ease) {
    const { W, H, d } = view, X = (p) => cx + p[0] * W * 0.46, Y = (p) => cy - p[1] * S;
    if (!cache) {
      cache = document.createElement('canvas'); cache.width = W * d; cache.height = H * d;
      const k = cache.getContext('2d'); k.scale(d, d); k.lineWidth = 0.7; k.globalCompositeOperation = 'lighter';
      const thread = (a, b, color, alpha) => { const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b), m = (x2 - x1) * 0.52; k.strokeStyle = color; k.globalAlpha = alpha; k.beginPath(); k.moveTo(x1, y1); k.bezierCurveTo(x1 + m, y1, x2 - m, y2, x2, y2); k.stroke(); };
      const warm = ['#c98f73', '#8a7466', '#e0a184', '#6f6460', '#b9a08f'];
      form.left.forEach((a, i) => form.mid.forEach((b, n) => thread(a, b, warm[(i + n) % 5], 0.2)));
      form.mid.forEach((a, i) => form.right.forEach((b, n) => { const who = form.agents[Math.floor(n / 7)]; thread(a, b, who.status === 'off' ? '#5a524d' : COLORS[who.id] ?? '#fff', who.status === 'off' ? 0.14 : 0.24); }));
      k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1; k.strokeStyle = '#fff'; k.lineWidth = 1.2;
      for (const p of form.mid) { const x = X(p), y = Y(p), bend = p[1] * -10; k.beginPath(); k.moveTo(x - 22, y - bend); k.quadraticCurveTo(x, y + bend, x + 22, y - bend); k.stroke(); }
    }
    g.globalAlpha = ease; g.drawImage(cache, 0, 0, W, H);
    // Lights run along the threads while an agent is working
    const lights = heat > 0.05 ? 26 : 5;
    for (let i = 0; i < lights; i++) {
      const t = (clock * 0.35 + i * 0.381) % 1, second = i % 2, a = second ? form.mid[(i * 7) % 38] : form.left[(i * 5) % form.left.length], b = second ? form.right[(i * 3) % form.right.length] : form.mid[(i * 11) % 38];
      const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b), m = (x2 - x1) * 0.52, u = 1 - t, bz = (p, q, r, s) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s;
      g.fillStyle = i % 3 ? '#ffd9c6' : GOLD; g.fillRect(bz(x1, x1 + m, x2 - m, x2) - 1.5, bz(y1, y1, y2, y2) - 1.5, 3, 3);
    }
    const gap = (S * 2 * Math.min(0.62, form.inputs.length * 0.045)) / Math.max(1, form.inputs.length - 1);
    form.left.forEach((p, i) => { const x = X(p), y = Y(p); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 2, 4, 4); if (gap > 9 || i % 2 === 0) label(trim(form.inputs[i], Math.max(60, x - 26)), x - 9, y + 3.5, '#d9d4cb', 'right', 10); });
    form.agents.forEach((a, k) => { const p = form.right[k * 7 + 3]; label(trim(a.name, W * 0.13), X(p) + 9, Y(p) + 3.5, a.status === 'off' ? '#8f8981' : COLORS[a.id] ?? '#fff', 'left', 11); });
    g.globalAlpha = 1; const t = 'project board / shared', w = 160; g.fillStyle = '#0c0705'; g.fillRect(cx - w / 2, cy - S - 4, w, 20); g.strokeStyle = GOLD; g.lineWidth = 1; g.strokeRect(cx - w / 2 + 0.5, cy - S - 3.5, w - 1, 19); label(t, cx, cy - S + 10, '#fff', 'center', 11);
  }

  // Ticks down the right edge. The pointer is this computer's processor use.
  function ruler(W, H) {
    const top = H * 0.2, tall = H * 0.56;
    g.strokeStyle = '#6b655e'; g.globalAlpha = 0.8; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= 10; i++) { const y = Math.round(top + (i / 10) * tall) + 0.5; g.moveTo(W - 14, y); g.lineTo(W - (i % 5 ? 9 : 4), y); }
    g.stroke();
    const y = top + (1 - cpu / 100) * tall; g.globalAlpha = 1; g.fillStyle = CORAL; g.beginPath(); g.moveTo(W - 15, y); g.lineTo(W - 23, y - 4); g.lineTo(W - 23, y + 4); g.fill();
  }

  function frame(now) {
    if (still.matches) return;
    requestAnimationFrame(frame);
    if (now - last < 31) return; // 30 a second, like the look this is based on, and easy on the computer.
    const dt = (now - last) / 1000; last = now;
    if (document.hidden || !canvas.offsetParent) return;
    fps += (1 / dt - fps) * 0.08;
    draw(Math.min(dt, 0.08));
  }
  still.addEventListener('change', () => (still.matches ? draw(0) : requestAnimationFrame(frame)));
  requestAnimationFrame(frame);

  function rebuild(next, animate) {
    if (!state) return;
    prev = animate ? form : null; form = make[next](); prev ??= form; name = next; cache = null; morph = animate ? 0 : 1;
    // The network uses the full width, so its dots have to be placed to match.
    if (form.wide) { const k = (view.W * 0.46) / (Math.min(view.W * 0.4, view.H * 0.41) || 1); for (let i = 0; i < N; i++) form.p[i * 3] *= k; }
    if (still.matches) draw(0);
  }

  return {
    options,
    get form() { return name; },
    go: (next) => next !== name && rebuild(next, true),
    refresh: () => still.matches && draw(0),
    cpu(v) { cpu = v; },
    files(list) { files = list; if (['clusters', 'layers'].includes(name)) rebuild(name, name === 'clusters'); },
    update(next, latest) {
      const first = !state; state = next;
      tags = latest;
      const { project, usage, agents } = state, now = { brain: project.board.items, calendar: usage.days, clusters: [...touched()], layers: [project.board, agents.map((a) => a.status)] }[name], key = JSON.stringify(now ?? '');
      if (first || (now && sig[name] !== key)) rebuild(name, false);
      sig[name] = key;
      if (still.matches) draw(0);
    },
    // Numbers for the corner. They describe what is on screen right now.
    info() {
      const n = (v) => v.toFixed(2), rows = {
        attractor: () => { const [x, y, z] = lorenz[Math.floor(head)]; return [['x', n(x)], ['y', n(y)], ['z', n(z)], ['lyapunov', '0.906']]; },
        knot: () => [['crossings', 3], ['genus', 1], ['strands', STRANDS], ['turn', `${Math.round(((turn % TAU) / TAU) * 360)}°`]],
        layers: () => [['inputs', form.inputs?.length ?? 0], ['links', count(form.links ?? 0)], ['agents', state.agents.length], ['ready', state.agents.filter((a) => a.connected).length]],
        clusters: () => [['files', files.length], ['folders', files.length ? form.folders ?? 0 : 0], ['changed', touched().size], ['points', count(N)]],
        calendar: () => [['year', new Date().getFullYear()], ['active days', form.active ?? 0], ['tokens', count(form.total ?? 0)], ['points', count(N)]],
      }[name]?.() ?? [['form', name], ['points', count(N)], ['morph', `${Math.round(morph * 100)}%`], ['board', state.project.board.items.length]];
      return { rows, fps: still.matches ? 0 : Math.round(fps), clock };
    },
    pulse({ agentId }) { if (!still.matches) for (let i = 0; i < 46; i++) sparks.push({ i: Math.floor(Math.random() * N), t: -Math.random() * 0.3, color: COLORS[agentId] ?? '#fff' }); },
  };
}
