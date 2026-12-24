// Two windows over the main screen: a map of what each agent did, and a usage page. Both draw only saved records.
import { COLORS, SAYS, count, dayKey } from '/stage.js';

const $ = (id) => document.getElementById(id), TAU = Math.PI * 2;
const cut = (s, n) => { s = String(s).replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
function svg(tag, at = {}, ...kids) { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); n.append(...kids.filter((k) => k != null && k !== false)); return n; }
function html(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
const press = (node, label, run) => { for (const [k, v] of [['role', 'button'], ['tabindex', 0], ['aria-label', label]]) node.setAttribute(k, v); node.onclick = run; node.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } }; return node; };

export function createWindows() {
  let state = null, chosen = null, days = 30, metric = 'tokens', mapSeen = '', useSeen = '';

  // What each agent has done in the open project
  function team() {
    const { project, agents, duet } = state, said = Object.values(project.rooms).flat().sort((a, b) => a.at - b.at);
    const list = agents.map((a) => { const mine = said.filter((m) => m.from === a.id && m.kind !== 'notice'); return { id: a.id, name: a.name, says: SAYS[a.status], off: a.status === 'off', groups: [['Replies', mine.map((m) => m.text)], ['Files', [...new Set(mine.flatMap((m) => [...m.files ?? [], ...m.made ?? []]))]], ['Board', project.board.items.filter((i) => i.by === a.id).map((i) => i.text)], ['Actions', project.activity.filter((x) => x.agent === a.id).map((x) => x.text)]] }; });
    if (duet?.on) list.push({ id: 'duet', name: 'Duet', says: duet.error ? 'Has a problem' : 'Linked', off: false, groups: [['Tasks', duet.tasks.map((t) => t.title)]] });
    return list;
  }

  function wheel(list) {
    const cx = 480, cy = 305, out = svg('svg', { viewBox: '0 0 960 610' }), at = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], n = list.length;
    for (const r of [100, 136, 172, 208]) out.append(svg('circle', { cx, cy, r, class: 'ring' }));
    list.forEach((p, i) => {
      const a0 = -TAU / 4 + (i / n) * TAU + 0.05, a1 = -TAU / 4 + ((i + 1) / n) * TAU - 0.05, mid = (a0 + a1) / 2, color = COLORS[p.id] ?? '#fff', box = svg('g', { class: p.off ? 'wedge off' : 'wedge', color });
      const arc = (r) => { const [x, y] = at(r, a0), [u, v] = at(r, a1); return `M${x} ${y}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${u} ${v}`; };
      const [ex, ey] = at(236, a1);
      box.append(svg('path', { d: `M${cx} ${cy}L${at(236, a0).join(' ')}A236 236 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${ex} ${ey}Z`, class: 'hit' }), svg('path', { d: arc(236), class: 'rim' }), svg('path', { d: arc(228), class: 'teeth' }));
      const [hx, hy] = at(66, mid);
      p.groups.forEach(([, items], g) => items.slice(-9).forEach((_, k, all) => {
        const r = 100 + g * 36, a = all.length === 1 ? mid : a0 + 0.12 + (k / (all.length - 1)) * (a1 - a0 - 0.24), [x, y] = at(r, a), [qx, qy] = at(r * 0.66, (a + mid) / 2);
        box.append(svg('path', { d: `M${hx} ${hy}Q${qx} ${qy} ${x} ${y}`, class: 'thread' }), svg('circle', { cx: x, cy: y, r: 4.5, class: 'node' }));
      }));
      box.append(svg('line', { x1: cx, y1: cy, x2: hx, y2: hy, class: 'thread' }), svg('circle', { cx: hx, cy: hy, r: 9, class: 'node big' }));
      const [lx, ly] = at(262, mid), side = Math.cos(mid), anchor = Math.abs(side) < 0.3 ? 'middle' : side > 0 ? 'start' : 'end', done = p.groups.reduce((t, [, x]) => t + x.length, 0), last = p.groups.find(([, x]) => x.length)?.[1].at(-1);
      box.append(svg('text', { x: lx, y: ly - 4, 'text-anchor': anchor, class: 'name' }, p.name), svg('text', { x: lx, y: ly + 14, 'text-anchor': anchor }, p.off ? p.says : `${p.says}, ${done} ${done === 1 ? 'thing' : 'things'} done`));
      if (last) box.append(svg('text', { x: lx, y: ly + 30, 'text-anchor': anchor, class: 'dim' }, cut(last, 26)));
      out.append(press(box, `Open ${p.name}`, () => { chosen = p.id; mapSeen = ''; drawMap(); $('map-back').focus(); }));
    });
    out.append(svg('circle', { cx, cy, r: 30, class: 'hub' }), svg('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'hubname' }, 'You'));
    return out;
  }

  function branch(p) {
    const out = svg('svg', { viewBox: '0 0 960 610', color: COLORS[p.id] ?? '#fff' }), bx = 480, by = 540, n = p.groups.length;
    out.append(svg('text', { x: bx, y: 490, 'text-anchor': 'middle', class: 'ghost' }, p.name));
    p.groups.forEach(([title, items], i) => {
      const x = n === 1 ? bx : 125 + (i / (n - 1)) * 710, y = 345, shown = items.slice(-3).reverse();
      out.append(svg('path', { d: `M${bx} ${by}C${bx} ${by - 110} ${x} ${y + 120} ${x} ${y}`, class: 'thread strong' }));
      if (shown.length) out.append(svg('line', { x1: x, y1: y, x2: x, y2: y - 60 - (shown.length - 1) * 74, class: 'thread strong' }));
      shown.forEach((text, k) => { const ly = y - 60 - k * 74; out.append(svg('circle', { cx: x, cy: ly, r: 5, class: 'node' }), svg('text', { x, y: ly - 13, 'text-anchor': 'middle' }, svg('title', {}, cut(text, 400)), cut(text, n === 1 ? 70 : 27))); });
      out.append(svg('rect', { x: x - 58, y: y - 15, width: 116, height: 30, rx: 15, class: 'pill' }), svg('text', { x, y: y + 4, 'text-anchor': 'middle', class: 'pilltext' }, `${title} ${items.length}`));
    });
    out.append(svg('circle', { cx: bx, cy: by, r: 24, class: 'hub lit' }), svg('text', { x: bx, y: by + 46, 'text-anchor': 'middle' }, p.says));
    return out;
  }

  function drawMap() {
    if (!$('map-win').open || !state) return;
    const list = team(), sig = JSON.stringify([list, chosen]);
    if (sig === mapSeen) return;
    mapSeen = sig;
    const p = list.find((x) => x.id === chosen), focus = document.activeElement?.getAttribute?.('aria-label');
    $('map-title').textContent = p ? p.name : 'Agent map'; $('map-back').hidden = !p;
    $('map-note').textContent = p ? 'The newest three of each. Point at one to read it all.' : `${state.project.name}. From the middle out: replies, files, board, actions. Pick an agent to open it.`;
    $('map-body').replaceChildren(p ? branch(p) : wheel(list));
    if (focus) [...$('map-body').querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus)?.focus();
  }

  const KEYS = ['input', 'output', 'cacheRead', 'cacheWrite'], sum = (u) => KEYS.reduce((t, k) => t + (u[k] || 0), 0);
  const money = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, show = (n) => (metric === 'tokens' ? count(Math.round(n)) : money(n)), value = (u) => (metric === 'tokens' ? sum(u) : u.costEstimate || 0);
  const nameOf = (id) => state.agents.find((a) => a.id === id)?.name ?? id;

  function drawUsage() {
    if (!$('usage-win').open || !state) return;
    const sig = JSON.stringify([state.usage, days, metric, dayKey(new Date()), state.agents.map((a) => a.name)]);
    if (sig === useSeen) return;
    useSeen = sig;
    const dates = Array.from({ length: days }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - days + 1 + i); return d; }), logs = dates.map((d) => state.usage.days[dayKey(d)] ?? {});
    const by = new Map(); for (const log of logs) for (const [id, u] of Object.entries(log)) { const t = by.get(id) ?? { turns: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costEstimate: 0 }; for (const k in t) t[k] += u[k] || 0; by.set(id, t); }
    const all = [...by.values()], total = (k) => all.reduce((t, u) => t + u[k], 0), points = logs.map((l) => Object.values(l).reduce((t, u) => t + value(u), 0));
    for (const b of $('usage-win').querySelectorAll('[data-days]')) b.setAttribute('aria-pressed', Number(b.dataset.days) === days);
    for (const b of $('usage-win').querySelectorAll('[data-metric]')) b.setAttribute('aria-pressed', b.dataset.metric === metric);
    $('usage-note').textContent = metric === 'tokens' ? 'Everything your agents read and wrote in this app.' : 'An estimate at API prices. It is not a bill, and only Claude reports it.';
    const stat = (k, v) => html('div', {}, html('dt', { textContent: k }), html('dd', { textContent: v }));
    $('usage-stats').replaceChildren(stat(`Total, ${days} days`, show(points.reduce((a, b) => a + b, 0))), stat('Replies', total('turns').toLocaleString('en-US')), stat('New input', count(total('input'))), stat('Reused input', count(total('cacheRead'))), stat('Saved for reuse', count(total('cacheWrite'))), stat('Written', count(total('output'))));
    $('usage-chart').replaceChildren(...chart(dates, logs, points));
    const row = (cells, tag = 'td') => html('tr', {}, ...cells.map((c) => html(tag, { textContent: c })));
    $('usage-table').replaceChildren(html('thead', {}, row(['Agent', 'Replies', 'Input', 'Reused', 'Written', 'Tokens', 'API price'], 'th')), html('tbody', {}, ...[...by].sort((a, b) => sum(b[1]) - sum(a[1])).map(([id, u]) => { const r = row([nameOf(id), u.turns, count(u.input + u.cacheWrite), count(u.cacheRead), count(u.output), count(sum(u)), u.costEstimate ? money(u.costEstimate) : 'not given']); r.firstChild.className = 'dot'; r.firstChild.style.setProperty('--c', COLORS[id] ?? '#fff'); return r; })));
    const limits = [['claude', 'fiveHour', '5 hours'], ['claude', 'week', 'week'], ['astra', 'fiveHour', '5 hours'], ['astra', 'week', 'week']].flatMap(([id, key, label]) => { const w = state.usage.limits[id]?.[key]; return w && (!w.resetsAt || new Date(w.resetsAt) > new Date()) ? [[id, label, w]] : []; });
    $('usage-limits').replaceChildren(...(limits.length ? limits.map(([id, label, w]) => { const bar = html('i'); bar.style.width = `${Math.min(100, w.percent)}%`; return html('div', {}, html('b', { textContent: `${nameOf(id)}, ${label}` }), html('u', {}, bar), html('span', { textContent: `${Math.round(w.percent)}% used${w.resetsAt ? `, resets ${new Date(w.resetsAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}` })); }) : [html('p', { textContent: 'Your plan limits show up here after Claude or Astra replies.' })]));
    $('usage-days').replaceChildren(html('tbody', {}, ...dates.map((d, i) => [d, i]).reverse().filter(([, i]) => points[i]).map(([d, i]) => row([d.toLocaleDateString([], { month: 'short', day: 'numeric' }), show(points[i])]))));
  }

  function chart(dates, logs, points) {
    const W = 900, H = 220, L = 54, B = 26, T = 14, top = Math.max(...points), x = (i) => L + (i / (dates.length - 1)) * (W - L - 12), y = (v) => H - B - (top ? v / top : 0) * (H - B - T), day = (d) => d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const line = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(''), cross = svg('g', { class: 'cross', visibility: 'hidden' }, svg('line', { y1: T, y2: H - B }), svg('circle', { r: 5 })), tip = html('div', { className: 'tip', hidden: true });
    const pic = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': `${metric === 'tokens' ? 'Tokens' : 'Estimated API price'} each day for ${days} days. Use the arrow keys to read a day.` },
      ...(top ? [0, 0.5, 1] : [0]).map((k) => svg('g', { class: 'axis' }, svg('line', { x1: L, x2: W - 12, y1: y(top * k), y2: y(top * k) }), svg('text', { x: L - 8, y: y(top * k) + 4, 'text-anchor': 'end' }, show(top * k)))),
      ...[0, Math.floor((dates.length - 1) / 2), dates.length - 1].map((i, k) => svg('text', { x: x(i), y: H - 6, 'text-anchor': ['start', 'middle', 'end'][k], class: 'when' }, day(dates[i]))),
      top ? svg('path', { d: `${line}L${x(dates.length - 1)} ${H - B}L${L} ${H - B}Z`, class: 'area' }) : svg('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle' }, 'Nothing here yet. It fills in as your agents reply.'), top ? svg('path', { d: line, class: 'line' }) : null, cross);
    let on = dates.length - 1;
    const point = (i) => {
      on = Math.max(0, Math.min(dates.length - 1, i)); const px = x(on), py = y(points[on]);
      cross.setAttribute('visibility', 'visible'); cross.firstChild.setAttribute('x1', px); cross.firstChild.setAttribute('x2', px); cross.lastChild.setAttribute('cx', px); cross.lastChild.setAttribute('cy', py);
      tip.hidden = false; tip.replaceChildren(html('b', { textContent: `${day(dates[on])}: ${show(points[on])}` }), ...Object.entries(logs[on]).map(([id, u]) => html('span', { textContent: `${nameOf(id)} ${show(value(u))}` })));
      tip.style.left = `${(px / W) * 100}%`; tip.style.translate = px > W * 0.7 ? 'calc(-100% - 12px) 0' : '12px 0';
    };
    const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
    if (top) { pic.onpointermove = pic.onpointerdown = (e) => { const r = pic.getBoundingClientRect(); point(Math.round((((e.clientX - r.left) / r.width) * W - L) / (W - L - 12) * (dates.length - 1))); }; pic.onpointerleave = pic.onblur = hide; pic.onkeydown = (e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); point(tip.hidden ? on : on + step); } }; }
    return [pic, tip];
  }

  for (const [button, id, draw] of [['open-map', 'map-win', () => { chosen = null; mapSeen = ''; drawMap(); }], ['open-usage', 'usage-win', () => { useSeen = ''; drawUsage(); }]]) {
    $(button).onclick = () => { $(id).showModal(); draw(); };
    $(id).onclick = (e) => { if (e.target === $(id)) $(id).close(); }; // a click beside the window
    $(id).querySelector('.close').onclick = () => $(id).close();
  }
  $('map-back').onclick = () => { chosen = null; drawMap(); };
  for (const b of $('usage-win').querySelectorAll('[data-days]')) b.onclick = () => { days = Number(b.dataset.days); drawUsage(); };
  for (const b of $('usage-win').querySelectorAll('[data-metric]')) b.onclick = () => { metric = b.dataset.metric; drawUsage(); };
  return { update(next) { if (state && next.project.id !== state.project.id) chosen = null; state = next; drawMap(); drawUsage(); } };
}
