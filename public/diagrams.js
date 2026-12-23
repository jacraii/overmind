// The small diagrams. Everything drawn here comes from the app's own records or this computer.
import { COLORS, STATUS, fit, still } from '/stage.js';

const $ = (id) => document.getElementById(id);
const CYAN = '#19e3ff', YELLOW = '#fcee0a', SOFT = '#7fb0c0', LINE = '#0d4354', TEXT = '#dff8ff', TAU = Math.PI * 2;
const count = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
const text = (g, s, x, y, { color = SOFT, align = 'left', size = 12.5, weight = 400 } = {}) => { g.font = `${weight} ${size}px Saira`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y); };

export function createDiagrams() {
  let state = null, tree = null, system = [];
  const hot = new Map(); // which flow lines just carried something, by name
  const views = Object.fromEntries(['flow', 'lanes', 'map', 'tokens', 'pc'].map((id) => [id, fit($(id), () => paint(id))]));
  const paint = (id) => { const v = views?.[id]; if (!v?.W || !v.H || !state) return; v.g.clearRect(0, 0, v.W, v.H); v.g.globalAlpha = 1; draw[id](v.g, v.W, v.H); };
  const fresh = (key) => Math.max(0, 1 - (performance.now() - (hot.get(key) ?? -1e9)) / 1800);

  const draw = {
    flow(g, W, H) {
      const { agents, project } = state, pending = project.reviews.filter((r) => r.status === 'pending');
      const sent = Object.values(project.rooms).flat().filter((m) => m.from === 'user').length;
      const y = H / 2, w = Math.min(100, W * 0.22), xs = [0, 1, 2, 3].map((i) => w / 2 + 1 + i * ((W - w - 2) / 3));
      const line = (x1, y1, x2, y2, color, on, glow) => {
        g.strokeStyle = on || glow ? color : LINE; g.globalAlpha = 1; g.lineWidth = on || glow ? 2 : 1.2;
        g.setLineDash(on ? [7, 6] : []); g.lineDashOffset = still.matches ? 0 : -performance.now() / 28;
        g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo((x1 + x2) / 2, y1, (x1 + x2) / 2, y2, x2, y2); g.stroke(); g.setLineDash([]);
      };
      const box = (x, by, name, note, color, on, h = 40) => {
        g.fillStyle = on ? `${color}30` : '#03121a'; g.strokeStyle = color; g.globalAlpha = 1; g.lineWidth = on ? 2 : 1;
        g.beginPath(); g.moveTo(x - w / 2, by - h / 2); g.lineTo(x + w / 2 - 8, by - h / 2); g.lineTo(x + w / 2, by - h / 2 + 8); g.lineTo(x + w / 2, by + h / 2); g.lineTo(x - w / 2 + 8, by + h / 2); g.lineTo(x - w / 2, by + h / 2 - 8); g.closePath(); g.fill(); g.stroke();
        g.fontStretch = 'extra-condensed'; g.font = '700 14px Saira';
        text(g, name, x, note ? by - 2 : by + 5, { color: on ? '#fff' : color, align: 'center', size: Math.min(15, 14 * (w - 8) / g.measureText(name).width), weight: 700 });
        g.fontStretch = 'normal';
        if (note) text(g, note, x, by + 13, { align: 'center', size: 11.5 });
      };
      const tall = H > 200, h = Math.min(tall ? 42 : 30, (H - 6) / agents.length - 5), at = (i) => y + (i - (agents.length - 1) / 2) * (h + (tall ? 28 : 6));
      agents.forEach((a, i) => {
        const color = COLORS[a.id] ?? TEXT, on = a.status === 'working' || a.status === 'queued', wait = a.status === 'waiting';
        line(xs[0] + w / 2, y, xs[1] - w / 2, at(i), color, on, wait || fresh(`in:${a.id}`));
        line(xs[1] + w / 2, at(i), xs[2] - w / 2, y, wait ? YELLOW : color, wait, fresh(`review:${a.id}`));
      });
      line(xs[2] + w / 2, y, xs[3] - w / 2, y, STATUS.done, false, fresh('board'));
      box(xs[0], y, 'You', `${sent} sent`, YELLOW, pending.length > 0);
      agents.forEach((a, i) => box(xs[1], at(i), a.name, '', a.status === 'off' ? '#4d7583' : COLORS[a.id] ?? TEXT, a.status === 'working' || a.status === 'waiting', h));
      box(xs[2], y, 'Review', pending.length ? `${pending.length} waiting` : `${project.reviews.length} so far`, pending.length ? YELLOW : CYAN, pending.length > 0);
      box(xs[3], y, 'Board', `${project.board.items.length} ${project.board.items.length === 1 ? 'item' : 'items'}`, STATUS.done, fresh('board') > 0);
    },
    lanes(g, W, H) {
      const span = 30 * 60_000, now = Date.now(), left = W > 260 ? 82 : 60, foot = 15, h = (H - foot) / state.agents.length;
      g.strokeStyle = LINE; g.lineWidth = 1;
      for (let m = 0; m <= 30; m += 5) {
        const x = left + ((30 - m) / 30) * (W - left - 1);
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H - foot); g.stroke();
        if (m % 10 === 0) text(g, m ? `${m}m` : 'now', x, H - 2, { align: m ? 'center' : 'right', size: 11.5 });
      }
      state.agents.forEach((a, i) => {
        const y = h * (i + 0.5);
        text(g, a.name, 0, y + 4, { color: a.status === 'off' ? SOFT : COLORS[a.id] ?? TEXT });
        g.strokeStyle = LINE; g.beginPath(); g.moveTo(left, y); g.lineTo(W, y); g.stroke();
        for (const e of state.project.activity) if (e.agent === a.id && now - e.at < span) {
          const tall = Math.min(h * 0.8, e.kind === 'review' ? 22 : 13);
          g.fillStyle = e.kind === 'review' ? YELLOW : COLORS[a.id] ?? TEXT;
          g.fillRect(left + (1 - (now - e.at) / span) * (W - left - 3), y - tall / 2, 2.5, tall);
        }
      });
    },
    map(g, W, H) {
      if (!tree) return;
      if (!tree.nodes.length) return text(g, 'No files here yet', W / 2, H / 2 + 4, { align: 'center' });
      const cx = W / 2, cy = H / 2, rx = W / 2 - 6, ry = H / 2 - 6, touched = new Set(Object.values(state.project.rooms).flat().flatMap((m) => m.files ?? []).map((f) => f.replaceAll('\\', '/')));
      const at = (n) => [cx + Math.cos(n.angle) * n.r * rx, cy + Math.sin(n.angle) * n.r * ry];
      g.lineWidth = 0.8; g.strokeStyle = CYAN; g.globalAlpha = 0.32; g.beginPath();
      for (const n of tree.nodes) { const [x, y] = at(n), [px, py] = n.parent ? at(n.parent) : [cx, cy]; g.moveTo(px, py); g.lineTo(x, y); }
      g.stroke(); g.globalAlpha = 1;
      for (const n of tree.nodes) {
        const [x, y] = at(n), mine = touched.has(n.path), d = n.folder ? 4.5 : mine ? 5 : 2.4;
        g.fillStyle = mine ? YELLOW : n.folder ? '#fff' : n.color; g.fillRect(x - d / 2, y - d / 2, d, d);
      }
      g.fillStyle = CYAN; g.beginPath(); g.arc(cx, cy, 4, 0, TAU); g.fill();
    },
    tokens(g, W, H) {
      const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
      const sums = days.map((d) => Object.entries(state.usage.days[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] ?? {}).map(([id, u]) => [id, u.input + u.output + u.cacheRead + u.cacheWrite]));
      const totals = sums.map((s) => s.reduce((t, [, n]) => t + n, 0)), top = Math.max(...totals), step = W / 7, base = H - 16;
      days.forEach((d, i) => {
        const x = i * step + step * 0.18, w = step * 0.64;
        g.fillStyle = LINE; g.fillRect(x, base - 2, w, 2);
        let y = base;
        for (const [id, n] of sums[i]) { const h = top ? (n / top) * (base - 18) : 0; g.fillStyle = COLORS[id] ?? TEXT; g.fillRect(x, y - h, w, h); y -= h; }
        if (totals[i]) text(g, count(totals[i]), x + w / 2, y - 4, { align: 'center', color: TEXT, size: 11.5 });
        text(g, d.toLocaleDateString([], { weekday: step < 34 ? 'narrow' : 'short' }), x + w / 2, H - 2, { align: 'center', size: 11.5, color: i === 6 ? TEXT : SOFT });
      });
      if (!top) text(g, 'No tokens used yet', W / 2, H / 2, { align: 'center' });
    },
    pc(g, W, H) {
      g.strokeStyle = LINE; g.lineWidth = 1;
      for (const p of [0, 0.5, 1]) { const y = 1 + p * (H - 2); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (const [key, color] of [['ram', '#b967ff'], ['cpu', CYAN]]) {
        const pts = system.map((s, i) => [W - (system.length - 1 - i) * (W / 59), H - 1 - (s[key] / 100) * (H - 2)]);
        if (pts.length < 2) continue;
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.strokeStyle = color; g.lineWidth = 2; g.stroke();
        g.lineTo(W, H); g.lineTo(pts[0][0], H); g.fillStyle = color; g.globalAlpha = 0.14; g.fill(); g.globalAlpha = 1;
      }
    },
  };

  setInterval(() => { if (!document.hidden && !still.matches) paint('flow'); }, 50);
  setInterval(() => { if (!document.hidden) { paint('lanes'); if (still.matches) paint('flow'); } }, 1000);
  document.fonts.load('700 14px Saira').then(() => Object.keys(views).forEach(paint));

  return {
    update(next) { state = next; Object.keys(views).forEach(paint); },
    pulse({ agentId, kind }) { hot.set(kind === 'board' ? 'board' : kind === 'review' ? `review:${agentId}` : `in:${agentId}`, performance.now()); },
    system(s) { system = [...system, s].slice(-60); $('cpu').textContent = `${s.cpu}%`; $('ram').textContent = `${s.ram}%`; $('ram').title = `${s.usedGb} of ${s.totalGb} GB`; paint('pc'); },
    files({ files, more }) { tree = layout(files); $('map-count').textContent = files.length ? `${more ? 'First ' : ''}${files.length}` : ''; paint('map'); },
  };
}

const KINDS = [[/\.(m?[jt]sx?|luau?|py|cs|cpp|rs|go|java)$/i, '#19e3ff'], [/\.(css|html?|svg)$/i, '#b967ff'], [/\.(png|jpe?g|gif|webp|blend|fbx|glb|rbxl?m?x?|mp[34]|wav)$/i, '#ff2a6d'], [/\.(md|txt|json|ya?ml|toml)$/i, '#05ffa1']];
// Turns file names into a wheel: folders near the middle, files toward the edge.
function layout(files) {
  const root = { kids: new Map(), folder: true };
  for (const path of files) {
    let node = root;
    path.split('/').forEach((name, i, parts) => {
      if (!node.kids.has(name)) node.kids.set(name, { kids: new Map(), folder: i < parts.length - 1, path, color: KINDS.find(([r]) => r.test(name))?.[1] ?? '#7fb0c0' });
      node = node.kids.get(name);
    });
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
