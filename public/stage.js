// The big picture in the middle. The graphics card draws the dots; labels, threads and readouts are drawn on top.
import { createPoints } from '/points.js';
import { grainCount } from '/sea.js';
import * as F from '/forms.js';
import * as X from '/scenes.js';
import { COLORS, CORAL, GOLD, TAU, lorenz, lorenzAt, theme } from '/forms.js';
export { COLORS, CORAL, FORMS, GOLD, STATUS, dayKey, mix, theme } from '/forms.js';
export const SAYS = { off: 'Not connected', idle: 'Ready', queued: 'Up next', busy: 'In another project', working: 'Working', waiting: 'Waiting for you' };
export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const count = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString('en-US'));
const BLAST = 2.3, TITLE = getComputedStyle(document.documentElement).getPropertyValue('--title') || 'sans-serif';
const MONO = '"JetBrains Mono", Consolas, monospace';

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

// Scenes with small round side views, and scenes that fill the corner the starburst sits in
const SCOPED = new Set(['brain', 'galaxy', 'helix', 'bubbles', 'cubes', 'tesseract', 'mobius', 'swarm', 'diamonds', 'knot', 'field', 'gold']), NO_BURST = new Set(['logo', 'layers', 'ship', 'city', 'wires', 'curtain', 'wave', 'pillars', 'earth', 'flock', 'duet']);

export function createStage(canvas, under) {
  const view = fit(canvas, () => { cache = null; if (form?.wide) rebuild(name, false); if (still.matches) draw(0); });
  const { g } = view, options = { labels: true, spin: true, dots: true };
  let state = null, files = [], cpu = 0, name = 'brain', form = F.sphere(), prev = form, morph = 1, turn = 0.35, clock = 0, heat = 0, head = 0, last = 0, fps = 0, cache = null, tags = [], sparks = [], margin = 0, dots = createPoints(under);
  const sig = {};

  // Shapes that never change are kept, so switching back to them is instant.
  const once = {}, keep = (id, fn) => () => (once[id] ??= fn());
  const scenes = { galaxy: X.galaxy, helix: X.helix, warp: X.warp, wheel: X.wheel, bubbles: X.bubbles, curtain: X.curtain, diamonds: X.diamonds, cubes: X.cubes, tesseract: X.tesseract, arcs: X.arcs, fan: X.fan, ribbon: X.ribbon, tree: X.lightTree, gold: X.goldTree, pillars: X.pillars, wave: X.wave, mobius: X.mobius, earth: X.earth, hole: X.hole, logo: () => X.logo(RAYS) };
  let step = 0, held = 0, filming = false, shot = 0, reel = null, zoom = 1, pace = {}, blast = null; const smoother = (t) => { const n = Math.min(1, t); return n * n * (3 - 2 * n); };
  const make = {
    ...Object.fromEntries(Object.entries(scenes).map(([id, fn]) => [id, keep(id, fn)])), swarm: () => X.swarm(state), duet: () => X.duet(state.duet?.tasks ?? []), wires: () => X.wires(state, files), flock: () => (once[`flock${step}`] ??= X.flock(step)),
    brain: () => F.brain(state?.project.board.items ?? []), sphere: keep('sphere', F.sphere), spark: keep('spark', () => F.spark(RAYS)), ship: keep('ship', () => F.voyage()), field: keep('field', F.field), attractor: keep('attractor', F.attractor), knot: keep('knot', F.knot),
    city: () => F.city(files, touched()), ring: () => F.ring(state, files), clusters: () => F.clusters(files, touched()), calendar: () => F.calendar(state?.usage.days ?? {}), layers: () => F.layers(state, files),
  };
  const touched = () => new Set(Object.values(state?.project.rooms ?? {}).flat().flatMap((m) => m.files ?? []).map((p) => p.replaceAll('\\', '/')));

  // The reel's scenes, made ahead so nothing stutters while it's being recorded. The ships and the network draw their own detail.
  const FINE = { logo: () => X.logo(RAYS), hole: X.hole, ribbon: X.ribbon, galaxy: X.galaxy, helix: X.helix, warp: X.warp, wheel: X.wheel, field: F.field, brain: make.brain, city: make.city, swarm: make.swarm, wires: make.wires };
  const push = () => (name === 'ship' ? 0.8 + 0.3 * smoother(shot / 12) : 0.94 + 0.16 * smoother(shot / 6));
  // Quick cuts: each scene lands close, with a blink of light, instead of drifting in
  const snappy = () => filming && pace.snap && !form.scene && name !== 'logo';
  const made = (id) => reel?.[id] ?? make[id]();

  function draw(dt) {
    const { W, H } = view;
    if (!W || !H || !state) return;
    clock += dt; if (filming) { shot += dt; if (snappy()) zoom = 0.96 + 0.26 * Math.exp(-shot * 13) + shot * 0.1; else zoom += ((reel ? push() : 1) - zoom) * Math.min(1, dt * 2); } morph = still.matches ? 1 : Math.min(1, morph + dt / (blast ? BLAST : options.quick ? 0.35 : filming ? (form.scene ? pace.ship ?? 5 : pace[name] ?? pace.other ?? 1.5) : 1.5));
    if (blast) { blast.t += dt; if (blast.t > BLAST) blast = null; }
    const since = blast ? blast.t - BLAST * 0.14 : -1, kick = since >= 0 ? Math.exp(-since * 5) : 0;
    // Fish, then a swarm, then birds
    if (form.hold && !still.matches && (held += dt) > form.hold) { step = (step + 1) % 3; rebuild(name, true); }
    canvas.parentElement.classList.toggle('sea', !!form.scene);
    canvas.parentElement.classList.toggle('flip', !!form.flip && !still.matches && Math.floor(clock / 2.4) % 2 === 1);
    const ease = morph * morph * (3 - 2 * morph), busy = state.agents.some((a) => a.status === 'working'), waiting = state.agents.some((a) => a.status === 'waiting');
    heat += ((busy ? 1 : waiting ? 0.4 : 0) - heat) * Math.min(1, dt * 2.5);
    if (form.flat || form.sway) { const at = form.home ?? 0, home = Math.round((turn - at) / TAU) * TAU + at; turn += (home + (form.wide ? 0 : Math.sin(clock * 0.4) * (form.sway ?? 0.16) * options.spin) - turn) * Math.min(1, dt * 3 + (still.matches || (snappy() && shot < 0.1) ? 1 : 0)); }
    else if (options.spin) turn += dt * (0.22 + heat * 0.5);

    g.clearRect(0, 0, W, H);
    const cx = W / 2 + Math.sin(clock * 71) * kick * W * 0.018, cy = H * (W < 480 ? 0.54 : 0.49) + Math.cos(clock * 83) * kick * W * 0.018, S = (1 + kick * 0.16) * Math.min(W * 0.4, H * 0.41) * (filming && H > W * 1.3 ? 1.3 : 1) * (form.wide ? 1 : prev.fit + (form.fit - prev.fit) * ease) * (reel && filming ? zoom : filming ? 0.8 + 0.3 * smoother(shot / 16) : 1), tilt = prev.tilt + (form.tilt - prev.tilt) * ease + (form.flat ? 0 : Math.sin(clock * 0.21) * (form.bob ?? 0.05)), lens = form.flat ? 0 : 0.2;
    if (name === 'logo') form.alpha = 0.95 * Math.min(1, Math.max(0.2, (S / 470 / view.d) ** 2)); // the same glow on a small or a big screen
    const s = Math.sin(turn), c = Math.cos(turn), st = Math.sin(tilt), ct = Math.cos(tilt);
    const at = ([x, y, z]) => { const X = x * c - z * s, Z = x * s + z * c; const d = y * st + Z * ct, q = 1 / (1 - d * lens); return [cx + X * S * q, cy - (y * ct - Z * st) * S * q, d]; };
    const spot = (i) => at([form.p[i * 3], form.p[i * 3 + 1], form.p[i * 3 + 2]]);
    if (dots?.lost) dots = null;
    under.hidden = !dots;
    if (dots) dots.draw({ dots: options.dots, W, H, d: view.d, cx, cy, S, c, s, ct, st, k: lens, ease, morph, heat, clock, blast: !!blast }, prev, form); else plain(at, ease);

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

    if (name === 'attractor') comet(at, ease, dt);
    if (SCOPED.has(name) && W > 620 && H > 420) scopes(W, H, ease); else margin = 0;
    if (form.boxed) for (const b of form.boxed) node(b, at(b.at), ease);

    if (name !== 'logo') ruler(W, H);
    if (options.labels && !filming && ease > 0.6) {
      form.notes?.forEach((q, i) => { const b = at(q.at); note(q.t, b[0], b[1], i % 2 ? -1 : 1); });
      if (name === 'knot') form.marks.forEach((m, i) => { const q = at(m); note(`crossing ${i + 1}/3`, q[0], q[1], i % 2 ? -1 : 1); });
      if (name === 'clusters') form.spots.slice(0, 40).filter((q, i) => q?.mine || i % 13 === 4).slice(0, 5).forEach((q, i) => { const b = at(q.at); note(q.name.split('/').at(-1), b[0], b[1], i % 2 ? -1 : 1); });
      if (name === 'city' && form.spots.length) { const tall = [...form.spots].sort((a, b) => b.mine - a.mine || !!b.name - !!a.name || b.h - a.h); [tall[0], tall[3], tall[7]].filter(Boolean).forEach((q, i) => card(`city / ${q.name ? q.name.split('/').at(-1) : 'abc'[i]}`, at(q.at), [1, -1, 1][i], [-40, -14, 12][i])); }
      if (name === 'ship') form.spots.forEach((q) => card(q.name, at(F.rock(q.at, clock % 6000, form.boat[3])), q.dir, q.dy));
      if (name === 'calendar' && form.today) { const q = at(form.today); note('today', q[0], q[1], -1); }
      if (name === 'brain' || name === 'sphere') callouts(W, H, spot, ease);
    }
    if (H > 330 && W > 420 && !NO_BURST.has(name)) burst(g, 62, H - 164, Math.min(46, H * 0.085), clock * 0.9);

    sparks = sparks.filter((k) => (k.t += dt * 1.1) < 1);
    for (const k of sparks) if (k.t > 0) { const t = k.t, [sx, sy] = spot(k.i), e = 1 - (1 - t) ** 2; g.globalAlpha = 1 - t; g.fillStyle = k.color; const d = 3.4; g.fillRect(cx + (sx - cx) * (0.2 + e * 1.15) - d / 2, cy + (sy - cy) * (0.2 + e * 1.15) - d / 2, d, d); }
    if (snappy() && shot < 0.2) { g.globalAlpha = 0.4 * Math.exp(-shot * 22); g.fillStyle = theme.light; g.fillRect(0, 0, W, H); }
    if (blast) boom(W, H, cx, cy, since);
    g.globalAlpha = 1;
  }

  // The flash, the shock rings and the words that slam in one letter at a time
  function boom(W, H, cx, cy, t) {
    if (t < 0) return;
    const R = Math.hypot(W, H) / 2, flash = Math.min(1, 1.5 * Math.exp(-t * 9));
    if (flash > 0.01) { const f = g.createRadialGradient(cx, cy, 0, cx, cy, R); f.addColorStop(0, '#fff'); f.addColorStop(0.35, 'rgba(255,214,170,.85)'); f.addColorStop(1, 'rgba(255,110,60,.25)'); g.globalAlpha = flash; g.fillStyle = f; g.fillRect(0, 0, W, H); }
    [[0, 1.5, '#fff', 5], [0.07, 1.05, '#ff9a5c', 2.5], [0.16, 0.8, '#ff4f8b', 1.5]].forEach(([wait, speed, color, wide]) => { const u = t - wait; if (u < 0) return; const r = R * 1.15 * (1 - Math.exp(-u * 2.6 * speed)), a = Math.exp(-u * 3.4); if (a < 0.02) return; g.globalAlpha = a; g.strokeStyle = color; g.lineWidth = wide * (0.4 + a) * Math.max(1, W / 900); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); for (let i = 0; i < 48; i++) { const q = (i / 48) * TAU + u, l = i % 4 ? 6 : 16; g.beginPath(); g.moveTo(cx + Math.cos(q) * (r + 8), cy + Math.sin(q) * (r + 8)); g.lineTo(cx + Math.cos(q) * (r + 8 + l), cy + Math.sin(q) * (r + 8 + l)); g.stroke(); } });
    const text = blast.text, size = Math.min(W * 0.145, H * 0.2), away = Math.max(0, (t - blast.stay) / 0.22); if (away >= 1) return;
    g.save(); g.font = `800 ${size}px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const widths = [...text].map((q) => g.measureText(q).width), fitted = Math.min(1, (W * 0.9) / widths.reduce((a, b) => a + b, 0)); let x = cx - (widths.reduce((a, b) => a + b, 0) * fitted) / 2;
    [...text].forEach((q, i) => {
      const u = Math.min(1, Math.max(0, (t - 0.03 - i * 0.028) / 0.13)), big = fitted * (1 + (1 - u) ** 2 * 3.2 + away * 0.5), mid = x + (widths[i] * fitted) / 2, split = (1 - u) * 14 + kick(t) * 7; x += widths[i] * fitted; if (u <= 0) return;
      for (const [dx, color, a] of [[-split, '#ff3d7f', 0.75], [split, '#35d6ff', 0.75], [0, '#fff', 1]]) { g.setTransform(view.d * big, 0, 0, view.d * big, (cx + (mid - cx) * (1 + away * 0.25) + dx) * view.d, cy * view.d); g.globalAlpha = a * u * (1 - away); if (!dx && color === '#fff') { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 18 * view.d; } g.fillStyle = color; g.fillText(q, 0, 0); g.shadowBlur = 0; }
    });
    g.restore();
  }
  const kick = (t) => Math.exp(-t * 6);

  function label(text, x, y, color, align = 'left', size = 10.5) { g.font = `500 ${size}px ${MONO}`; g.textAlign = align; g.fillStyle = color; g.fillText(text, x, y); }
  const trim = (text, width) => { g.font = `500 11px ${MONO}`; let t = String(text).replace(/\s+/g, ' '); if (g.measureText(t).width <= width) return t; while (t && g.measureText(`${t}…`).width > width) t = t.slice(0, -1); return `${t}…`; };

  // An outlined tag with an elbow line to a small ring
  function note(text, x, y, dir) {
    const t = trim(text, 200), w = g.measureText(t).width + 12, bx = Math.max(6, Math.min(view.W - w - 6, dir > 0 ? x + 34 : x - 34 - w)), by = y - 30;
    g.globalAlpha = 0.9; g.strokeStyle = theme.accent; g.lineWidth = 1;
    g.beginPath(); g.arc(x, y, 5, 0, TAU); g.moveTo(x + dir * 4, y - 4); g.lineTo(x + dir * 20, by + 9); g.lineTo(dir > 0 ? bx : bx + w, by + 9); g.stroke();
    g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(bx, by, w, 18); g.strokeRect(bx + 0.5, by + 0.5, w - 1, 17);
    label(t, bx + 6, by + 13, '#fff', 'left', 11);
  }

  // A small dark card with live screen coordinates
  function card(text, [x, y], dir, dy) {
    const t = trim(text.toUpperCase(), 170), w = Math.max(118, g.measureText(t).width + 16), bx = Math.max(6, Math.min(view.W - w - 24, dir > 0 ? x + 26 : x - 26 - w)), by = Math.max(view.W < 560 ? 124 : 0, y + dy);
    g.globalAlpha = 0.85; g.strokeStyle = '#d9d4cb'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(dir > 0 ? bx : bx + w, by + 16); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 2, 4, 4);
    g.fillStyle = 'rgba(6,6,7,.88)'; g.fillRect(bx, by, w, 34); g.globalAlpha = 1; label(t, bx + 8, by + 14, '#fff', 'left', 11); label(`x:${x.toFixed(1)}  y:${y.toFixed(1)}`, bx + 8, by + 27, '#a39c93', 'left', 10);
  }

  // Used only when the graphics card isn't available
  function plain(at, ease) {
    const n = Math.min(form.n, 3000);
    for (let i = 0; i < n; i++) { const j = i * 3, q = at([0, 1, 2].map((k) => prev.p[(j + k) % prev.p.length] + (form.p[j + k] - prev.p[(j + k) % prev.p.length]) * ease)), c = (ease < 0.5 ? prev : form).c; g.globalAlpha = form.flat ? 0.95 : Math.max(0.14, Math.min(1, 0.58 + q[2] * 0.5)); g.fillStyle = `rgb(${c[j]},${c[j + 1]},${c[j + 2]})`; g.fillRect(q[0] - 1, q[1] - 1, 2, 2); }
    g.globalAlpha = 1;
  }

  // Filled tags down both sides, each tied to a dot
  function callouts(W, H, spot, ease) {
    const narrow = W < 560, w = narrow ? 116 : 148, top = Math.max(H * 0.24, narrow ? 132 : 0), room = H * 0.44;
    tags.slice(0, narrow ? 4 : 6).forEach((tag, i) => {
      const right = i % 2 === 1, row = Math.floor(i / 2), x = right ? W - w - 16 - margin : 16, y = top + row * (room / 2.4) + (right ? -22 : 0), [px, py] = spot((i * 617 + 211) % 5000), side = right ? x : x + w;
      const color = tag.wait ? GOLD : theme.accent;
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
      g.globalAlpha = 0.8 * ease; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = theme.accent; g.lineWidth = 1; g.stroke();
      g.fillStyle = theme.light; g.globalAlpha = 0.7 * ease;
      for (let i = 0; i < form.n; i += Math.floor(form.n / 800)) { const j = i * 3, px = form.p[j] * Math.cos(a) - form.p[j + 2] * Math.sin(a), py = up ? form.p[j + 1] : form.p[j + 2]; g.fillRect(x + px * r * 0.76, y - py * r * 0.76, 1, 1); }
    });
  }

  // A small window with a colored title bar and a name from the project
  function node({ kind, name: words, color }, [x, y], ease) {
    const w = Math.min(150, view.W * 0.27), h = 46, bx = x - w / 2, by = y - h / 2; g.globalAlpha = ease; g.fillStyle = 'rgba(5,10,10,.93)'; g.fillRect(bx, by, w, h); g.fillStyle = color; g.fillRect(bx, by, w, 14); g.strokeStyle = theme.light; g.lineWidth = 0.7; g.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    label(kind, bx + 6, by + 10.5, '#fff', 'left', 10); label(trim(words, w - 14), bx + 7, by + 28, '#fff', 'left', 11); g.fillStyle = color; g.fillRect(bx + 7, by + 35, w - 14, 4);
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
    const y = top + (1 - cpu / 100) * tall; g.globalAlpha = 1; g.fillStyle = theme.accent; g.beginPath(); g.moveTo(W - 15, y); g.lineTo(W - 23, y - 4); g.lineTo(W - 23, y + 4); g.fill();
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
    prev = animate ? form : null; held = 0; if (next !== name) step = 0; form = made(next); prev ??= form; name = next; cache = null; morph = animate ? 0 : 1;
    // The network uses the full width, so its dots have to be placed to match.
    if (form.wide) { const k = (view.W * 0.46) / (Math.min(view.W * 0.4, view.H * 0.41) || 1); for (let i = 0; i < form.p.length; i += 3) form.p[i] *= k; }
    if (still.matches) draw(0);
  }

  return {
    options,
    get form() { return name; },
    go: (next) => { if (next === name) return; blast = null; rebuild(next, true); },
    film(on, speed = {}) { pace = speed; if (on && !filming) zoom = 0.8; filming = on; shot = 0; if (!on) reel = null; },
    /** The dots blow apart, some words slam in, and the dots gather again: into the same scene, or into the name at the end of a recording. */
    win(text, last = false) { if (!state || still.matches) return; const next = last ? 'logo' : name; blast = { text, t: 0, stay: last ? 0.62 : 0.95 }; if (last) { rebuild(next, true); shot = 0; } else { prev = form; morph = 0; } },
    /** Makes the reel's scenes one at a time. Resolves to false if `wanted` stops being true. */
    async prepare(ids, wanted) { const all = {}; for (const id of ids) { await new Promise((r) => setTimeout(r, 30)); if (!wanted()) return false; if (id === 'ship') { make.ship(); dots?.warm(); } else all[id] = FINE[id] ? F.densely(FINE[id]) : ((f) => ({ ...f, alpha: f.alpha * 1.6 }))(make[id]()); } await document.fonts.ready; all.logo = F.densely(FINE.logo); reel = all; return true; },
    refresh: () => still.matches && draw(0),
    cpu(v) { cpu = v; },
    files(list) { files = list; if (['clusters', 'layers', 'city', 'ring', 'wires'].includes(name)) rebuild(name, !form.wide); },
    update(next, latest) {
      const first = !state; state = next;
      tags = latest;
      const { project, usage, agents } = state, now = { brain: project.board.items, calendar: usage.days, clusters: [...touched()], city: [...touched()], swarm: agents.map((a) => [a.name, a.status]), duet: state.duet?.tasks.map((t) => [t.title, t.status]) ?? [], wires: [project.board.items, agents.map((a) => a.name)], ring: [project.board, project.activity.length], layers: [project.board, agents.map((a) => a.status)] }[name], key = JSON.stringify(now ?? '');
      if (first || (now && sig[name] !== key)) rebuild(name, false);
      sig[name] = key;
      if (still.matches) draw(0);
    },
    // Numbers for the corner. They describe what is on screen right now.
    info() {
      const total = () => (options.dots && form.scene ? grainCount(form.scene, view) : form.n).toLocaleString('en-US');
      const heading = () => `${Math.round((((turn % TAU) + TAU) % TAU / TAU) * 360)}°`, n = (v) => v.toFixed(2), rows = {
        attractor: () => { const [x, y, z] = lorenz[Math.floor(head)]; return [['x', n(x)], ['y', n(y)], ['z', n(z)], ['lyapunov', '0.906']]; },
        knot: () => [['crossings', 3], ['genus', 1], ['strands', form.strands], ['turn', `${Math.round(((turn % TAU) / TAU) * 360)}°`]],
        layers: () => [['inputs', form.inputs?.length ?? 0], ['links', count(form.links ?? 0)], ['agents', state.agents.length], ['ready', state.agents.filter((a) => a.connected).length]],
        clusters: () => [['files', files.length], ['folders', files.length ? form.folders ?? 0 : 0], ['changed', touched().size], ['points', form.n.toLocaleString('en-US')]],
        city: () => [['file towers', form.towers ?? 0], ['turn', heading()], ['changed', touched().size], ['points', form.n.toLocaleString('en-US')]],
        ship: () => [['points', total()], ['heading', heading()], ['pitch', `${Math.round(form.tilt * 57.3)}°`], ['morph', `${Math.round(morph * 100)}%`]],
        field: () => [['strands', form.strands], ['points', form.n.toLocaleString('en-US')], ['turn', heading()], ['morph', `${Math.round(morph * 100)}%`]],
        ring: () => [['words', form.wordCount ?? 0], ['files', files.length], ['board', state.project.board.items.length], ['turn', heading()]],
        calendar: () => [['year', new Date().getFullYear()], ['active days', form.active ?? 0], ['tokens', count(form.total ?? 0)], ['points', form.n.toLocaleString('en-US')]],
      }[name]?.() ?? [...(form.facts ?? [['form', name]]), ['points', total()], ['morph', `${Math.round(morph * 100)}%`], ['board', state.project.board.items.length]].slice(0, 4);
      return { rows, fps: still.matches ? 0 : Math.round(fps), clock };
    },
    pulse({ agentId }) { if (!still.matches) for (let i = 0; i < 46; i++) sparks.push({ i: Math.floor(Math.random() * form.n), t: -Math.random() * 0.3, color: COLORS[agentId] ?? '#fff' }); },
  };
}
