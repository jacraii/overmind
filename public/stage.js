// The reactor. Lit parts are real readings: seconds, Claude's limits, board items and agent states.
// The sweep, the turning brackets and the sphere's slow spin are decoration.
export const COLORS = { claude: '#19e3ff', astra: '#b967ff', practice: '#8fa9b8', user: '#fcee0a' };
export const STATUS = { next: '#ff2a6d', doing: '#19e3ff', done: '#05ffa1' };
export const SAYS = { off: 'Not connected', idle: 'Ready', queued: 'Up next', working: 'Working', waiting: 'Waiting for you' };
export const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2, UP = -Math.PI / 2, YELLOW = '#fcee0a';

/** Fits a canvas to its box and keeps it sharp. */
export function fit(canvas, onSize) {
  const g = canvas.getContext('2d'), view = { g, W: 0, H: 0 };
  new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2);
    view.W = canvas.clientWidth; view.H = canvas.clientHeight;
    canvas.width = view.W * d; canvas.height = view.H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    onSize?.();
  }).observe(canvas);
  return view;
}

// A ball made of triangles: an icosahedron split twice, with each edge kept once.
const ball = (() => {
  const t = (1 + Math.sqrt(5)) / 2, unit = (p) => { const l = Math.hypot(...p); return p.map((n) => n / l); };
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mids = new Map();
  const mid = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!mids.has(k)) mids.set(k, V.push(unit(V[a].map((n, i) => n + V[b][i]))) - 1); return mids.get(k); };
  for (let n = 0; n < 2; n++) F = F.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  const edges = new Map();
  for (const f of F) f.forEach((a, i) => { const b = f[(i + 1) % 3]; edges.set(a < b ? `${a},${b}` : `${b},${a}`, [a, b]); });
  return { V, E: [...edges.values()] };
})();

export function createStage(canvas) {
  const view = fit(canvas, () => still.matches && draw(0));
  const { g } = view;
  let agents = [], items = [], limits = {}, sparks = [], heat = 0, spin = 0, last = 0;
  const spots = new Map();

  const arc = (cx, cy, r, from, to, color, width, alpha = 1) => {
    g.strokeStyle = color;
    g.globalAlpha = alpha * 0.22; g.lineWidth = width * 3.5; g.beginPath(); g.arc(cx, cy, r, from, to); g.stroke();
    g.globalAlpha = alpha; g.lineWidth = width; g.beginPath(); g.arc(cx, cy, r, from, to); g.stroke();
  };

  function draw(dt) {
    const { W, H } = view;
    if (!W || !H) return;
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.min(H * 0.43, W * 0.3);
    const waiting = agents.some((a) => a.status === 'waiting'), busy = agents.some((a) => a.status === 'working');
    const main = waiting ? YELLOW : '#19e3ff';
    heat += ((busy ? 1 : waiting ? 0.35 : 0) - heat) * Math.min(1, dt * 2.5);
    spin += dt * (0.16 + heat * 0.8);

    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.35);
    glow.addColorStop(0, waiting ? 'rgba(252,238,10,.4)' : `rgba(60,225,255,${0.42 + heat * 0.25})`);
    glow.addColorStop(0.45, waiting ? 'rgba(200,160,0,.12)' : 'rgba(0,150,200,.17)');
    glow.addColorStop(1, 'rgba(0,60,90,0)');
    g.globalAlpha = 1; g.fillStyle = glow; g.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

    // Crosshair and range rings
    g.strokeStyle = main; g.lineWidth = 1; g.globalAlpha = 0.16;
    g.beginPath(); g.moveTo(0, cy); g.lineTo(W, cy); g.moveTo(cx, 0); g.lineTo(cx, H); g.stroke();

    // Sweep
    if (g.createConicGradient && !still.matches) {
      const sweep = g.createConicGradient(spin * 1.6, cx, cy);
      sweep.addColorStop(0, 'rgba(25,227,255,0)'); sweep.addColorStop(0.82, 'rgba(25,227,255,0)'); sweep.addColorStop(1, 'rgba(25,227,255,.26)');
      g.globalAlpha = 1; g.fillStyle = sweep; g.beginPath(); g.arc(cx, cy, R * 0.95, 0, TAU); g.fill();
    }

    // Outer scale
    g.strokeStyle = main;
    for (const long of [false, true]) {
      g.globalAlpha = long ? 0.95 : 0.4; g.lineWidth = long ? 2 : 1; g.beginPath();
      for (let i = 0; i < 180; i++) {
        if ((i % 15 === 0) !== long) continue;
        const a = (i / 180) * TAU + spin * 0.12, c = Math.cos(a), s = Math.sin(a), len = long ? 0.07 : 0.035;
        g.moveTo(cx + c * R, cy + s * R); g.lineTo(cx + c * R * (1 + len), cy + s * R * (1 + len));
      }
      g.stroke();
    }
    arc(cx, cy, R * 0.985, 0, TAU, main, 1, 0.5);

    // Seconds
    const now = new Date(), sec = now.getSeconds();
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = i <= sec ? 0.95 : 0.13; g.strokeStyle = i === sec ? '#fff' : main; g.lineWidth = R * 0.035;
      g.beginPath(); g.arc(cx, cy, R * 0.93, UP + (i / 60) * TAU + 0.02, UP + ((i + 1) / 60) * TAU - 0.02); g.stroke();
    }

    // Claude's two limits. A dotted ring means there is no reading.
    for (const [value, r, color] of [[limits.day, 0.84, '#05ffa1'], [limits.week, 0.775, '#ff2a6d']]) {
      g.globalAlpha = 0.28; g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash(value == null ? [2, 6] : []);
      g.beginPath(); g.arc(cx, cy, R * r, 0, TAU); g.stroke(); g.setLineDash([]);
      if (value) arc(cx, cy, R * r, UP, UP + (Math.min(value, 100) / 100) * TAU, color, Math.max(3, R * 0.022));
    }

    // One segment for every board item
    const n = Math.max(items.length, 1), gap = Math.min(0.05, 1.2 / n);
    if (!items.length) arc(cx, cy, R * 0.69, 0, TAU, '#0d4354', R * 0.03, 0.8);
    items.forEach((item, i) => arc(cx, cy, R * 0.69, UP + (i / n) * TAU + gap, UP + ((i + 1) / n) * TAU - gap, STATUS[item.status], R * 0.04, item.status === 'done' ? 0.75 : 1));

    // Turning brackets
    for (const [r, size, count, speed] of [[0.61, 1.1, 3, -0.7], [0.565, 0.35, 8, 0.45]])
      for (let i = 0; i < count; i++) { const a = spin * speed + (i / count) * TAU; arc(cx, cy, R * r, a, a + size * (3 / count) * (count > 3 ? 1.2 : 1), main, 2, 0.6); }

    // Ball
    const s = Math.sin(spin), c = Math.cos(spin), tilt = 0.42, st = Math.sin(tilt), ct = Math.cos(tilt), size = R * 0.47;
    const P = ball.V.map(([x, y, z], i) => {
      const k = 1 + Math.sin(i * 1.7 + spin * 6) * heat * 0.07, X = x * c - z * s, Z = x * s + z * c;
      return [cx + X * size * k, cy + (y * ct - Z * st) * size * k, y * st + Z * ct];
    });
    g.strokeStyle = main;
    for (const front of [false, true]) {
      g.globalAlpha = front ? 0.72 : 0.13; g.lineWidth = front ? 1 : 0.7; g.beginPath();
      for (const [a, b] of ball.E) if ((P[a][2] + P[b][2] > 0) === front) { g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); }
      g.stroke();
    }
    g.fillStyle = '#fff';
    for (const [x, y, z] of P) if (z > 0) { g.globalAlpha = 0.3 + z * 0.7; const d = 1.4 + z * 1.4; g.fillRect(x - d / 2, y - d / 2, d, d); }
    const core = g.createRadialGradient(cx, cy, 0, cx, cy, size * 0.75);
    core.addColorStop(0, `rgba(255,255,255,${0.75 + heat * 0.25})`); core.addColorStop(0.25, waiting ? 'rgba(252,238,10,.5)' : 'rgba(90,235,255,.5)'); core.addColorStop(1, 'rgba(0,120,160,0)');
    g.globalAlpha = 1; g.fillStyle = core; g.beginPath(); g.arc(cx, cy, size * 0.75, 0, TAU); g.fill();

    // Agents, each with a pointer line and a label
    const half = Math.ceil(agents.length / 2);
    agents.forEach((a, i) => {
      const right = i % 2 === 1, row = Math.floor(i / 2), rows = right ? Math.floor(agents.length / 2) : half;
      const angle = (rows === 1 ? -0.12 : -0.36 + (row / (rows - 1)) * 0.72), dir = right ? 1 : -1;
      const x = cx + dir * Math.cos(angle) * R * 1.13, y = cy + Math.sin(angle) * R * 1.13;
      const color = a.status === 'waiting' ? YELLOW : COLORS[a.id] ?? '#dff8ff', off = a.status === 'off', r = Math.max(8, R * 0.065);
      spots.set(a.id, { x, y, color });
      g.strokeStyle = color; g.fillStyle = color;
      if (a.status === 'working' || a.status === 'waiting') { g.globalAlpha = 0.7; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + dir * size, cy); g.lineTo(x, y); g.stroke(); }
      if (a.status === 'waiting') { const p = still.matches ? 0.4 : (performance.now() / 1100) % 1; g.globalAlpha = 1 - p; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + p * 26, 0, TAU); g.stroke(); }
      g.globalAlpha = off ? 0.5 : 1; g.lineWidth = 2;
      for (let k = 0; k < 4; k++) { const b = k * (TAU / 4) + 0.25 + (off ? 0 : spin * 1.4); g.beginPath(); g.arc(x, y, r, b, b + 1.05); g.stroke(); }
      g.beginPath(); g.arc(x, y, r * 0.4, 0, TAU); off ? g.stroke() : g.fill();
      const edge = right ? W - 6 : 6, ly = y - r - 8;
      g.lineWidth = 1; g.beginPath(); g.moveTo(x + dir * r * 0.75, y - r * 0.75); g.lineTo(x + dir * (r + 6), ly); g.lineTo(edge, ly); g.stroke();
      g.textAlign = right ? 'right' : 'left';
      g.globalAlpha = off ? 0.75 : 1; g.font = `700 ${W > 520 ? 19 : 15}px Saira`; g.fillText(a.name, edge, ly - 6);
      g.fillStyle = '#7fb0c0'; g.globalAlpha = 1; g.font = '400 13px Saira'; if (W > 520) g.fillText(SAYS[a.status], edge, ly + 16);
    });

    sparks = sparks.filter((k) => (k.t += dt * 1.4) < 1);
    for (const k of sparks) {
      const from = spots.get(k.id); if (!from || k.t < 0) continue;
      const t = k.inward ? k.t : 1 - k.t, wave = Math.sin(k.t * Math.PI);
      g.globalAlpha = wave; g.fillStyle = from.color;
      g.fillRect(from.x + (cx - from.x) * t + k.dx * wave - 1.5, from.y + (cy - from.y) * t + k.dy * wave - 1.5, 3, 3);
    }
    g.globalAlpha = 1;
  }

  function frame(now) {
    if (still.matches) return;
    requestAnimationFrame(frame);
    if (now - last < 15) return; // About 60 a second is plenty, even on a faster screen.
    if (!document.hidden) draw(Math.min((now - last) / 1000, 0.05));
    last = now;
  }
  still.addEventListener('change', () => (still.matches ? draw(0) : requestAnimationFrame(frame)));
  setInterval(() => still.matches && draw(0), 1000);
  requestAnimationFrame(frame);

  return {
    update(next) { agents = next.agents; items = next.items.slice(-60); limits = next.limits; if (still.matches) draw(0); },
    pulse({ agentId, kind }) {
      if (still.matches) return;
      const inward = ['board', 'edit', 'review'].includes(kind);
      for (let n = 0; n < 26; n++) sparks.push({ id: agentId, inward, t: -n * 0.025, dx: (Math.random() - 0.5) * 60, dy: (Math.random() - 0.5) * 60 });
    },
  };
}
