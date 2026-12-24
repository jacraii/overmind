// The numbered panels. Everything drawn here comes from the app's own records or this computer.
import { COLORS, STATUS, GOLD, CORAL, theme, SAYS, count, dayKey, fit, still } from '/stage.js';

const $ = (id) => document.getElementById(id);
const SOFT = '#a39c93', LINE = '#2b2724', TEXT = '#f4f1ec', TAU = Math.PI * 2;
const text = (g, s, x, y, { color = SOFT, align = 'left', size = 10.5 } = {}) => { g.font = `500 ${size}px "JetBrains Mono", Consolas, monospace`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y); };
const spent = (u) => u.input + u.output + u.cacheRead + u.cacheWrite;
export const ANSWERS = { pending: GOLD, approved: '#f4f1ec', changes: CORAL, declined: '#8c3f2a', expired: '#4a4541' };

export function createDiagrams() {
  let state = null, tree = null, system = [], angle = 0;
  const views = Object.fromEntries(['lanes', 'map', 'matrix', 'tokens', 'pc', 'mini', 'replies', 'sent'].map((id) => [id, fit($(id), () => paint(id))]));
  const paint = (id) => { const v = views?.[id]; if (!v?.W || !v.H || !state || (id === 'mini' && v.H < 50)) return; v.g.clearRect(0, 0, v.W, v.H); v.g.globalAlpha = 1; draw[id](v.g, v.W, v.H); };

  const draw = {
    // One bar per minute
    lanes(g, W, H) {
      const now = Date.now(), bars = new Array(30).fill(0);
      for (const e of state.project.activity) { const m = Math.floor((now - e.at) / 60_000); if (m >= 0 && m < 30) bars[29 - m] += 1; }
      const top = Math.max(4, ...bars), step = W / 30;
      bars.forEach((n, i) => { const h = Math.max(2, (n / top) * H); g.fillStyle = i === 29 ? theme.accent : n ? theme.light : '#59524c'; g.fillRect(i * step, H - h, Math.max(1.5, step - 2), h); });
    },
    map(g, W, H) {
      if (!tree) return;
      if (!tree.nodes.length) return text(g, 'no files here yet', W / 2, H / 2 + 4, { align: 'center' });
      const cx = W / 2, cy = H / 2, rx = W / 2 - 5, ry = H / 2 - 5, touched = new Set(Object.values(state.project.rooms).flat().flatMap((m) => m.files ?? []).map((f) => f.replaceAll('\\', '/')));
      const at = (n) => [cx + Math.cos(n.angle) * n.r * rx, cy + Math.sin(n.angle) * n.r * ry];
      g.lineWidth = 0.7; g.strokeStyle = theme.accent; g.globalAlpha = 0.5; g.beginPath();
      for (const n of tree.nodes) { const [x, y] = at(n), [px, py] = n.parent ? at(n.parent) : [cx, cy]; g.moveTo(px, py); g.lineTo(x, y); }
      g.stroke(); g.globalAlpha = 1;
      for (const n of tree.nodes) { const [x, y] = at(n), mine = touched.has(n.path), d = n.folder ? 4 : mine ? 5 : 2.2; g.fillStyle = mine ? GOLD : n.folder ? theme.accent : TEXT; g.fillRect(x - d / 2, y - d / 2, d, d); }
    },
    // One square per review, newest last
    matrix(g, W, H) {
      const list = state.project.reviews, cols = Math.max(6, Math.floor(W / 20)), rows = Math.max(1, Math.floor(H / 13)), w = W / cols, h = H / rows, shown = list.slice(-cols * rows);
      for (let i = 0; i < cols * rows; i++) { const r = shown[i]; g.fillStyle = r ? ANSWERS[r.status] : '#171412'; g.fillRect((i % cols) * w, Math.floor(i / cols) * h, w - 3, h - 3); }
    },
    tokens(g, W, H) {
      const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
      const sums = days.map((d) => Object.entries(state.usage.days[dayKey(d)] ?? {}).map(([id, u]) => [id, spent(u)]));
      const totals = sums.map((s) => s.reduce((t, [, n]) => t + n, 0)), top = Math.max(...totals), step = W / 7, base = H - 15;
      days.forEach((d, i) => {
        const x = i * step + step * 0.14, w = step * 0.72;
        g.fillStyle = LINE; g.fillRect(x, base - 1, w, 1);
        let y = base;
        for (const [id, n] of sums[i]) { const h = top ? (n / top) * (base - 16) : 0; g.fillStyle = COLORS[id] ?? TEXT; g.fillRect(x, y - h, w, h); y -= h; }
        if (totals[i]) text(g, count(totals[i]), x + w / 2, y - 4, { align: 'center', color: TEXT, size: 10 });
        text(g, d.toLocaleDateString([], { weekday: 'narrow' }), x + w / 2, H - 2, { align: 'center', color: i === 6 ? TEXT : SOFT });
      });
      if (!top) text(g, 'no tokens yet', W / 2, H / 2, { align: 'center' });
    },
    pc(g, W, H) {
      const step = W / 60;
      system.forEach((s, i) => { const x = W - (system.length - i) * step; g.fillStyle = '#4a4541'; g.fillRect(x, H - (s.ram / 100) * H, step - 0.8, 1.5); g.fillStyle = i === system.length - 1 ? theme.accent : theme.light; const h = Math.max(1, (s.cpu / 100) * H); g.fillRect(x, H - h, Math.max(1, step - 1.2), h); });
    },
    // Seconds between your message and each reply. The dots sit on a time line, tallest is slowest.
    replies(g, W, H) {
      const list = waits().slice(-24), top = Math.max(1, ...list.map((w) => w.s)), step = W / 24;
      g.strokeStyle = LINE; for (const y of [0.5, H / 2, H - 0.5]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      if (!list.length) return text(g, 'no replies yet', W / 2, H / 2 + 14, { align: 'center' });
      list.forEach((w, i) => { const x = W - (list.length - i - 0.5) * step, y = H - 5 - (w.s / top) * (H - 12); g.strokeStyle = COLORS[w.from] ?? TEXT; g.beginPath(); g.moveTo(x, H - 1); g.lineTo(x, y); g.stroke(); g.fillStyle = i === list.length - 1 ? '#fff' : COLORS[w.from] ?? TEXT; g.fillRect(x - 2.5, y - 2.5, 5, 5); });
    },
    // A waveform: one bar per message you sent, as tall as the message is long
    sent(g, W, H) {
      const list = mine().slice(-Math.floor(W / 5)), top = Math.max(1, ...list.map((m) => Math.sqrt(m.text.length)));
      g.fillStyle = LINE; g.fillRect(0, H / 2, W, 1);
      list.forEach((m, i) => { const h = Math.max(3, (Math.sqrt(m.text.length) / top) * (H - 4)); g.fillStyle = i === list.length - 1 ? theme.accent : theme.light; g.fillRect(W - (list.length - i) * 5, (H - h) / 2, 3, h); });
    },
    // A little constellation in the sidebar: one group of stars per agent, bright when it's connected.
    mini(g, W, H) {
      const R = Math.min(W * 0.42, H * 0.44), s = Math.sin(angle), c = Math.cos(angle), n = 54, P = [];
      for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, k = Math.sqrt(1 - y * y) * (0.72 + 0.28 * Math.sin(i * 5.3)), a = i * 2.39996, x = Math.cos(a) * k * 1.15, z = Math.sin(a) * k; P.push([W / 2 + (x * c - z * s) * R, H / 2 - y * R * 0.78, x * s + z * c]); }
      g.strokeStyle = '#8f8981'; g.lineWidth = 0.6;
      for (let i = 0; i < n; i++) for (const j of [i + 3, i + 5]) if (j < n) { g.globalAlpha = 0.16 + Math.max(0, P[i][2]) * 0.3; g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke(); }
      P.forEach(([x, y, z], i) => { const a = state.agents[i % state.agents.length], d = i % 6 ? 2 : 3.4; g.globalAlpha = 0.45 + Math.max(0, z) * 0.55; g.fillStyle = a.status === 'off' ? '#7d766e' : a.status === 'waiting' ? GOLD : COLORS[a.id] ?? TEXT; g.beginPath(); g.arc(x, y, d / 1.6, 0, TAU); g.fill(); });
    },
  };

  const all = () => Object.values(state.project.rooms).flat().sort((a, b) => a.at - b.at), mine = () => all().filter((m) => m.from === 'user');
  const waits = () => Object.values(state.project.rooms).flatMap((room) => { let asked = 0; return room.flatMap((m) => { if (m.from === 'user') { asked = m.at; return []; } const s = asked && (m.at - asked) / 1000; asked = 0; return s ? [{ from: m.from, s, at: m.at }] : []; }); }).sort((a, b) => a.at - b.at);
  const row = (cells, tag = 'td') => { const tr = document.createElement('tr'); for (const c of cells) { const td = document.createElement(tag); td.append(c); tr.append(td); } return tr; };
  const dot = (color, words) => { const s = document.createElement('span'); s.className = 'dot'; s.style.setProperty('--c', color); s.textContent = words; return s; };
  function lists() {
    const total = (id, key) => Object.values(state.usage.days).reduce((t, d) => t + (d[id] ? key(d[id]) : 0), 0);
    $('agents').replaceChildren(row(['Name', 'Replies', 'Tokens'], 'th'), ...state.agents.map((a) => { const r = row([dot(COLORS[a.id] ?? TEXT, a.name), String(total(a.id, (u) => u.turns)), count(total(a.id, spent))]); r.title = SAYS[a.status]; r.dataset.status = a.status; return r; }));
    const items = state.project.board.items, open = items.filter((i) => i.status !== 'done');
    $('queue-count').textContent = `${items.length - open.length}/${items.length}`;
    $('queue').replaceChildren(...(open.length ? [...open].sort((a, b) => (b.status === 'doing') - (a.status === 'doing')) : items.slice(-6)).slice(0, 7).map((i) => { const li = document.createElement('li'); li.append(dot(STATUS[i.status], i.text)); li.dataset.status = i.status; return li; }));
    if (!items.length) $('queue').append(Object.assign(document.createElement('li'), { textContent: 'the board is empty' }));
    const last = waits().at(-1); $('reply-last').textContent = last ? last.s < 90 ? `${last.s.toFixed(1)}s` : `${Math.round(last.s / 60)}m` : ''; $('sent-count').textContent = String(mine().length);
    const waiting = state.project.reviews.filter((r) => r.status === 'pending').length;
    $('matrix-count').textContent = waiting ? `${waiting} waiting` : String(state.project.reviews.length);
  }

  setInterval(() => { if (!document.hidden && !still.matches && $('mini').offsetParent) { angle += 0.012; paint('mini'); } }, 50);
  setInterval(() => { if (!document.hidden) paint('lanes'); }, 5000);
  document.fonts.load('500 11px "JetBrains Mono"').then(() => Object.keys(views).forEach(paint));

  return {
    recolor() { Object.keys(views).forEach(paint); },
    update(next) { state = next; lists(); Object.keys(views).forEach(paint); },
    system(s) { system = [...system, s].slice(-60); $('cpu').textContent = `${s.cpu}%`; $('ram').textContent = `${s.ram}%`; $('ram').title = `${s.usedGb} of ${s.totalGb} GB`; paint('pc'); },
    files({ files, more }) { tree = layout(files); $('map-count').textContent = files.length ? `${more ? 'first ' : ''}${files.length}` : ''; paint('map'); },
  };
}

// Turns file names into a wheel: folders near the middle, files toward the edge.
function layout(files) {
  const root = { kids: new Map(), folder: true };
  for (const path of files) {
    let node = root;
    path.split('/').forEach((name, i, parts) => { if (!node.kids.has(name)) node.kids.set(name, { kids: new Map(), folder: i < parts.length - 1, path }); node = node.kids.get(name); });
  }
  const depth = (n) => (n.kids.size ? 1 + Math.max(...[...n.kids.values()].map(depth)) : 0), deepest = depth(root) || 1;
  const nodes = [];
  let leaf = 0;
  const place = (n, level, parent) => {
    n.parent = parent; n.r = level / deepest;
    const kids = [...n.kids.values()];
    if (kids.length) { kids.forEach((k) => place(k, level + 1, n === root ? null : n)); n.angle = (kids[0].angle + kids.at(-1).angle) / 2; }
    else { n.angle = (leaf / files.length) * TAU; n.r *= 0.86 + (leaf % 3) * 0.07; leaf += 1; }
    if (n !== root) nodes.push(n);
  };
  if (files.length) place(root, 0, null);
  return { nodes };
}
