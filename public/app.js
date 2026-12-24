import { createStage, FORMS, mix, theme, SAYS, burst, count, dayKey, still } from '/stage.js';
import { createDiagrams } from '/diagrams.js';
import { prepare, listen } from '/attach.js';
import { createWindows } from '/windows.js';
import { pieces, spoken } from '/links.js';

const $ = (id) => document.getElementById(id);
const stage = createStage($('stage'), $('points')), diagrams = createDiagrams(), windows = createWindows();
let state, room = 'everyone', live = null;
const streams = new Map(); // replies still being written, so switching chats never loses the start of one
const drafts = new Map();

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'data') Object.assign(node.dataset, v);
    else if (k.startsWith('aria-')) node.setAttribute(k, v);
    else node[k] = v;
  }
  node.append(...kids.filter((k) => k != null && k !== false));
  return node;
}
// Colors are set from script because the page blocks inline styles.
const tint = (node, id) => { node.style.setProperty('--c', `var(--${id}, var(--text))`); return node; };

async function post(url, body = {}) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId: state?.project?.id, ...body }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    $('toast').hidden = true;
    return data;
  } catch (e) { toast(e instanceof TypeError ? 'The app stopped. Open Start Overmind again.' : e.message); return false; }
}
let toastTimer;
function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').hidden = true), 6000); }

// Small, safe text formatting. Everything is added as text, never as HTML.
function format(text) {
  const out = document.createDocumentFragment();
  text.split(/```[^\n]*\n?([\s\S]*?)(?:```|$)/).forEach((part, i) => {
    if (i % 2) return out.append(el('pre', { textContent: part.trimEnd() }));
    for (const block of part.split(/\n{2,}/)) {
      if (!block.trim()) continue;
      let list = null;
      let para = null;
      for (const line of block.split('\n')) {
        const item = line.match(/^\s*(?:[-*]|(\d+)\.)\s+(.*)/);
        if (item) { para = null; const tag = item[1] ? 'ol' : 'ul'; if (list?.localName !== tag) out.append(list = el(tag)); list.append(el('li', {}, ...inline(item[2]))); }
        else { list = null; if (!para) out.append(para = el('p')); else para.append(el('br')); para.append(...inline(line.replace(/^#{1,6}\s+(.*)/, '**$1**'))); }
      }
    }
  });
  return out;
}
const link = ({ href, site, cite, text }) => el('a', { href, title: href, className: cite ? 'cite' : '', target: '_blank', rel: 'noopener noreferrer', textContent: text, data: { site } });
const inline = (s) => pieces(s).flatMap((p) => p.href ? link(p) : p.code ? el('code', { textContent: p.code }) : p.bold ? el('strong', {}, ...inline(p.bold)) : p.italic ? el('em', {}, ...inline(p.italic)) : p.text.split(PINGS).map((w, i) => (i % 2 ? tint(el('b', { className: 'at', textContent: w }), idOf(w.slice(1))) : w)));
// Who a ping reaches, and the other names people type for them
const PINGS = /(?<![\w@])(@(?:claude|astra|chatgpt|codex|gpt|all|everyone)\b)/i;
const idOf = (name) => ({ chatgpt: 'astra', codex: 'astra', gpt: 'astra', all: 'user', everyone: 'user' })[name.toLowerCase()] ?? name.toLowerCase();

const agent = (id) => state.agents.find((a) => a.id === id);
const nameOf = (id) => (id === 'user' ? 'You' : id === 'duet' ? 'Duet' : agent(id)?.name ?? id);
const time = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// Redraw a section only when its data changed, so typing is never interrupted.
const drawn = {};
function when(key, data, fn) { const sig = JSON.stringify(data); if (drawn[key] !== sig) { drawn[key] = sig; fn(); } }

function render() {
  const { project, agents, usage } = state;
  const pending = project.reviews.filter((r) => r.status === 'pending');
  when('projects', [state.projects, project.id], () => $('project').replaceChildren(...state.projects.map((p) => el('option', { value: p.id, textContent: p.waiting && p.id !== project.id ? `${p.name} (needs you)` : p.name, selected: p.id === project.id, title: p.path }))));
  when('rooms', [agents, room], drawRooms);
  when('messages', [project.id, room, project.rooms[room], agents.map((a) => [a.connected, a.signing])], drawMessages);
  arrived(agents);
  when('reviews', pending, () => drawReviews(pending));
  when('board', [project.id, project.board, project.reviews.filter((r) => r.status !== 'pending')], drawBoard);
  when('duet', [{ ...state.duet, checkedAt: 0 }, project.name, agents.map((a) => a.connected)], drawDuet);
  when('links', agents.map((a) => [a.connected, a.connectors]), drawLinks);
  when('usage', [usage, agents.map((a) => a.connected), Math.floor(Date.now() / 60000)], drawUsage);
  when('activity', project.activity, () => $('activity').replaceChildren(...(project.activity.length ? project.activity.slice(-5).map((a) => el('li', { textContent: `[${stamp(a.at)}] ${nameOf(a.agent)}: ${a.text}` })) : [el('li', { textContent: 'nothing has happened yet' })])));
  when('stage', [state], () => stage.update(state, tags(pending)));
  when('diagrams', state, () => diagrams.update(state));
  when('windows', state, () => windows.update(state));
  when('backup', [state.backup, state.saved], drawBackup);
  when('files', [project.id, project.path, !!project.turn], loadFiles);
  announce(pending);
  readAloud(project);

  const waiting = agents.find((a) => a.status === 'waiting'), working = agents.find((a) => a.status === 'working');
  document.body.dataset.mood = waiting ? 'waiting' : working ? 'working' : 'calm';
  headline();
  const a = agent(room);
  $('room-name').textContent = document.body.dataset.view === 'desk' ? 'Project board' : room === 'everyone' ? 'Everyone' : a.name;
  $('room-tags').replaceChildren(el('mark', { textContent: waiting ? `${waiting.name} needs you` : working ? `${working.name} is working` : 'All quiet' }), el('span', { textContent: project.name }), ...(room === 'everyone' ? [] : [el('span', { textContent: SAYS[a.status] })]));
  $('prompt').textContent = `${room === 'everyone' ? 'everyone' : nameOf(room).toLowerCase()} #`;
  $('stop').hidden = !project.turn;
  document.querySelectorAll('[data-go=desk]').forEach((b) => { b.textContent = pending.length ? `Board (${pending.length})` : 'Board'; });
  document.title = pending.length ? `(${pending.length}) Needs you` : 'Overmind';
  drawDig();
}
// Research goes to Claude, so the button only shows in chats Claude can answer.
let digging = false;
const digger = () => state.agents.find((a) => a.canResearch && (room === 'everyone' || room === a.id));
function drawDig() {
  $('dig').hidden = !digger(); if (!digger()) digging = false;
  $('dig').setAttribute('aria-pressed', digging);
  $('text').placeholder = digging ? `what should ${digger().name} look into?` : 'message, or @ to ping an AI';
}
// The connectors on the user's Claude account, each with a switch.
function drawLinks() {
  const owner = state.agents.find((a) => a.connectors), c = owner?.connectors, says = { connected: '', 'needs-auth': 'Not signed in', failed: 'Not answering', pending: 'Still connecting', disabled: 'Off in Claude Code' };
  $('open-links').hidden = !c; if (!c) return;
  $('links-check').disabled = !!c.checking || !owner.connected;
  const spot = [...$('links-list').children].indexOf(document.activeElement); // keeps the keyboard where it was
  $('links-list').replaceChildren(...[c.error && el('p', { className: 'bad', textContent: c.error }), c.checking && el('p', { textContent: 'Asking Claude. This takes a few seconds and uses none of your plan.' })].filter(Boolean),
    ...(c.list?.length ? c.list.map((x) => el('button', { className: 'switch', role: 'switch', 'aria-checked': x.on, onclick: () => post('/api/connectors/set', { name: x.name, on: !x.on }) }, el('span', {}, el('b', { textContent: x.name.replace(/^claude\.ai /, '') }), el('small', { textContent: says[x.status] || `${x.tools} ${x.tools === 1 ? 'tool' : 'tools'}` })))) : c.checking || c.error ? [] : [el('p', { textContent: owner.connected ? (c.at ? 'No connectors on this Claude account yet.' : '') : 'Sign in to Claude first. Then your connectors show up here.' })]));
  $('links-list').children[spot]?.focus();
}

const stamp = (t) => { const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':'); };
// Labels pinned to the brain: agents first, then the newest board items and files.
function tags(pending) {
  const { agents, project } = state, files = Object.values(project.rooms).flat().flatMap((m) => m.files ?? []);
  return [...pending.slice(-1).map((r) => ({ text: `needs you: ${r.title}`, wait: true })), ...agents.map((a) => ({ text: `${a.name.toLowerCase()} · ${SAYS[a.status].toLowerCase()}`, dim: a.status === 'off', wait: a.status === 'waiting' })),
    ...project.board.items.slice(-2).reverse().map((i) => ({ text: `board · ${i.text}` })), ...files.slice(-1).map((f) => ({ text: `file · ${f.split(/[\\/]/).at(-1)}` }))];
}
const keys = Object.keys(FORMS);
function headline() {
  if (!FORMS[stage.form]) return;
  const mood = document.body.dataset.mood, { rows, fps, clock } = stage.info();
  $('tag').textContent = `VIEW-${String(keys.indexOf(stage.form) + 1).padStart(2, '0')}`;
  $('rec').textContent = { waiting: 'needs you', working: 'working', calm: 'live' }[mood];
  $('headline').textContent = FORMS[stage.form][1];
  $('subline').textContent = `${film ? 'overmind' : state.project.name.toLowerCase()} · ${fps} fps · t+${clock.toFixed(1)}s`;
  $('readout').replaceChildren(...rows.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
}
// The picture, panels and sidebar take on the scene's color. Chats and reviews keep theirs.
function recolor(id) {
  const accent = FORMS[id][2], css = (c) => `rgb(${c.map(Math.round).join(' ')})`;
  theme.accent = accent; theme.light = css(mix(accent, '#ffffff', 0.55));
  for (const box of [document.querySelector('main'), document.querySelector('.side')]) for (const [k, v] of [['--coral', accent], ['--line', css(mix('#1c1a19', accent, 0.2))], ['--panel', css(mix('#030303', accent, 0.045))], ['--soft', css(mix('#a39c93', accent, 0.3))]]) box.style.setProperty(k, v);
  diagrams.recolor();
}
function pickForm(id) { recolor(id); stage.go(id); document.querySelectorAll('#forms button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.form === id)); if (state) headline(); }

function drawRooms() {
  const real = state.agents.filter((a) => a.connected).length;
  const entry = (id, name, note, status) => tint(el('button', { className: 'room', 'aria-current': room === id, data: { status }, onclick: () => { drafts.set(room, $('text').value); room = id; $('text').value = drafts.get(id) ?? ''; grow(); drawTray(); document.body.dataset.view = 'chat'; tabs(); render(); } },
    el('span', {}, el('strong', { textContent: name }), el('small', { textContent: note }))), id === 'everyone' ? 'user' : id);
  $('rooms').replaceChildren(entry('everyone', 'Everyone', real ? `${real} connected` : 'Nobody yet', 'idle'),
    ...state.agents.map((a) => entry(a.id, a.name, a.connected ? SAYS[a.status] : a.signing?.url ? 'Signing in' : 'Sign in', a.status)));
}

// Each maker's own page does the sign-in. This app only starts it and hears whether it worked.
const PAGES = { claude: ['Claude\'s own page', 'It uses that account\'s Claude plan.'], astra: ['ChatGPT\'s own page', 'It uses that account\'s Codex limits, so pick the right one.'] };
function signInCard(a) {
  const go = (body, url = '/api/agents/signin') => async (e) => { e.preventDefault?.(); const b = e.currentTarget; b.disabled = true; await post(url, { agentId: a.id, ...body?.() }); b.disabled = false; };
  const [page, plan] = PAGES[a.id], s = a.signing, busy = s && !s.error;
  if (!busy) return tint(el('section', { className: 'signin' }, el('h3', { textContent: `Connect ${a.name}` }), s?.error && el('p', { className: 'bad', textContent: s.error }),
    el('button', { textContent: `Sign in to ${a.name}`, onclick: go() }), el('p', { textContent: `Opens ${page} in your browser. Choose Continue with Google there. ${plan}` })), a.id);
  const code = el('input', { placeholder: 'Code from the page', 'aria-label': 'Code from the page', autocomplete: 'off', spellcheck: false });
  return tint(el('section', { className: 'signin' }, el('h3', { textContent: `Finish in your browser` }), el('p', { textContent: `Sign in on ${page}, then come back. This changes by itself.` }),
    s.url && el('details', {}, el('summary', { textContent: 'No page, or it shows a code?' }), el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open the sign-in page' }),
      s.code && el('form', { onsubmit: async (e) => { e.preventDefault(); if (code.value.trim() && await post('/api/agents/signin', { agentId: a.id, code: code.value })) toast('Checking the code.'); } }, code, el('button', { className: 'quiet', textContent: 'Use code' }))),
    el('button', { className: 'quiet', textContent: 'Cancel', onclick: go(null, '/api/agents/signin/stop') })), a.id);
}
let here = null;
function arrived(agents) {
  const now = agents.filter((a) => a.connected).map((a) => a.id);
  if (here) for (const id of now) if (!here.includes(id) && signing.has(id)) { toast(`${nameOf(id)} is connected. Say hi.`); if (sound) beep(440, 660, 880); }
  here = now; signing.clear(); for (const a of agents) if (a.signing) signing.add(a.id);
}
const signing = new Set();

function drawMessages() {
  const box = $('messages');
  const list = state.project.rooms[room] ?? [];
  live = null;
  const writing = streams.get(`${state.project.id}:${room}`), going = writing && writing.at === state.project.turn?.startedAt;
  if (!list.length) {
    const a = agent(room), off = a && !a.connected;
    const cards = (room === 'everyone' ? state.agents : [a]).filter((x) => !x.connected && PAGES[x.id]).map(signInCard);
    return box.replaceChildren(el('div', { className: 'empty' },
      el('h2', { textContent: off ? `${a.name} isn't connected` : room === 'everyone' ? 'Talk to all your agents here' : `Chat with ${nameOf(room)}` }),
      off ? null : el('p', { textContent: 'Every agent reads the project board first, so you never have to repeat what another one did. Type @ to ping just one.' }),
      ...cards));
  }
  box.replaceChildren(...list.map((m) => {
    const dug = m.from !== 'user' && m.research && `Read ${m.research.pages} ${m.research.pages === 1 ? 'page' : 'pages'} in ${m.research.searches} ${m.research.searches === 1 ? 'search' : 'searches'}`;
    const used = m.usage && `${count((m.usage.input || 0) + (m.usage.output || 0) + (m.usage.cacheRead || 0) + (m.usage.cacheWrite || 0))} tokens`;
    const meta = [dug, m.files?.length && `Changed ${m.files.join(', ')}`, used].filter(Boolean).join('. ');
    return tint(el('article', { className: `msg ${m.from === 'user' ? 'user' : ''} ${m.kind ?? ''} ${dug ? 'report' : ''}` },
      el('div', { className: 'who' }, m.from === 'user' ? (m.research ? 'You, asking for research' : 'You') : el('button', { type: 'button', textContent: nameOf(m.from), title: `Ping ${nameOf(m.from)}`, onclick: () => ping(m.from) }), el('time', { textContent: time(m.at) })),
      el('div', { className: 'body' }, format(m.text)), ...pictures(m), meta && el('div', { className: 'meta', textContent: meta })), m.from);
  }));
  // Pinged someone who isn't signed in? The button is right there.
  const last = list.at(-1), missing = last.kind === 'notice' && agent(last.from);
  if (missing && !missing.connected && PAGES[missing.id]) box.append(signInCard(missing));
  if (going) showLive(writing);
  // A report is long and starts with its answer, so begin at its top. Everything else shows the newest line.
  if (!going && last.research && last.from !== 'user') box.scrollTop += box.lastElementChild.getBoundingClientRect().top - box.getBoundingClientRect().top;
  else box.scrollTop = box.scrollHeight;
}

// Pictures you sent, stills from your videos, and anything the agent made.
function pictures(m) {
  const open = (src, alt) => el('a', { href: src, target: '_blank', rel: 'noopener' }, el('img', { src, alt, loading: 'lazy' })), sent = m.media ?? [], out = [];
  const plain = sent.filter((p) => p.at === undefined), films = new Map();
  for (const p of sent) if (p.at !== undefined) films.set(p.name, [...films.get(p.name) ?? [], p]);
  if (plain.length) out.push(el('div', { className: 'shots' }, ...plain.map((p) => open(`/sent/${p.id}`, p.name))));
  for (const [name, stills] of films) out.push(el('div', { className: 'shots film' }, el('small', { textContent: `${name}, sent as ${stills.length} still pictures` }), ...stills.map((p) => open(`/sent/${p.id}`, `${p.at.toFixed(1)} seconds`))));
  if (m.made?.length) out.push(el('div', { className: 'shots' }, el('small', { textContent: `New in the project: ${m.made.join(', ')}` }), ...m.made.map((name, i) => { const src = `/made/${state.project.id}/${room}/${m.id}/${i}`; return /\.(mp4|webm)$/i.test(name) ? el('video', { src, controls: true, preload: 'metadata' }) : open(src, name); })));
  return out;
}

function showDelta(d) {
  const key = `${d.projectId}:${d.roomId}`, old = streams.get(key);
  const writing = old?.at === d.at ? old : { at: d.at, agentId: d.agentId, text: '' };
  writing.text += d.text;
  streams.set(key, writing);
  if (d.projectId === state.project.id && d.roomId === room) showLive(writing);
}
function showLive(d) {
  const box = $('messages');
  if (!live?.node.isConnected) {
    live = { body: el('div', { className: 'body' }) };
    live.node = tint(el('article', { className: 'msg' }, el('div', { className: 'who', textContent: nameOf(d.agentId) }), live.body), d.agentId);
    box.append(live.node);
  }
  const follow = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  live.body.replaceChildren(format(d.text));
  if (follow) box.scrollTop = box.scrollHeight;
}

function drawReviews(pending) {
  const box = $('messages'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40; // a card makes the chat shorter, so stay on the newest message
  const notes = Object.fromEntries([...$('reviews').querySelectorAll('.review')].map((n) => [n.dataset.id, n.querySelector('textarea').value]));
  $('reviews').replaceChildren(...pending.map((r) => {
    const note = el('textarea', { rows: 2, value: notes[r.id] ?? '', placeholder: 'What should change?', 'aria-label': 'Note for the agent' });
    const decide = (decision) => async () => {
      if (decision === 'changes' && !note.value.trim()) { note.focus(); return toast('Say what you want changed first.'); }
      const buttons = card.querySelectorAll('button');
      buttons.forEach((b) => (b.disabled = true));
      if (!await post('/api/review', { reviewId: r.id, decision, note: note.value })) buttons.forEach((b) => (b.disabled = false));
    };
    const card = el('article', { className: 'review', data: { id: r.id } },
      el('p', { textContent: r.type === 'work' ? `${nameOf(r.agent)} finished something for you to check` : `${nameOf(r.agent)} wants your OK before doing this` }),
      el('h2', { textContent: r.title }), el('pre', { textContent: r.detail, tabIndex: 0 }),
      r.cut > 0 && el('p', { textContent: `This is long, so ${r.cut.toLocaleString()} more characters aren't shown. Ask for a smaller change if you want to see it all.` }),
      note, el('div', { className: 'row' },
        el('button', { className: 'approve', textContent: 'Approve', onclick: decide('approve') }),
        el('button', { className: 'decline', textContent: 'Decline', onclick: decide('decline') }),
        el('button', { className: 'changes', textContent: 'Ask for changes', onclick: decide('changes') })));
    return card;
  }));
  if (atEnd) box.scrollTop = box.scrollHeight;
}

// Tasks Duet left on GitHub. Each one shows in full before you can start it.
const duetBox = el('div', { className: 'duet' }), picked = new Map();
function drawDuet() {
  const d = state.duet, act = (action, more) => async (e) => { e.currentTarget.disabled = true; const b = e.currentTarget; await post('/api/duet', { action, ...more?.() }); b.disabled = false; };
  if (!d) return duetBox.replaceChildren();
  const ready = state.agents.filter((a) => a.connected);
  const card = (t) => {
    const who = el('select', { 'aria-label': 'Who does it', onchange: (e) => picked.set(t.number, e.target.value) }, ...ready.map((a) => el('option', { value: a.id, textContent: a.name, selected: (picked.get(t.number) ?? ready[0]?.id) === a.id })));
    return el('article', { className: 'task', data: { status: t.status } }, el('strong', { textContent: t.title }), t.text && el('pre', { textContent: t.text, tabIndex: 0 }), el('small', { textContent: `#${t.number}${t.status === 'working' ? `. ${nameOf(t.agent)} is on it` : t.note ? `. ${t.note}` : ''}` }),
      t.status !== 'working' && el('div', { className: 'row' }, t.status === 'finished' ? el('button', { textContent: 'Done', onclick: act('done', () => ({ number: t.number })) }) : who,
        el('button', { className: t.status === 'finished' ? 'quiet' : '', textContent: t.status === 'finished' ? 'Run again' : 'Start', title: `Runs in ${state.project.name}`, onclick: act('start', () => ({ number: t.number, agentId: t.status === 'finished' ? t.agent : who.value })) }),
        t.status === 'new' && el('button', { className: 'quiet', textContent: 'Hide', onclick: act('hide', () => ({ number: t.number })) })));
  };
  const open = d.tasks.filter((t) => t.status !== 'done');
  duetBox.replaceChildren(el('h3', {}, 'From Duet', el('button', { className: 'switch', role: 'switch', 'aria-checked': d.on, 'aria-label': 'Get tasks from Duet', onclick: act(d.on ? 'off' : 'on') })),
    ...(d.error ? [el('p', { className: 'bad', textContent: d.error })] : []),
    ...(open.length ? [el('p', { className: 'none', textContent: `Tasks run in the open project, ${state.project.name}.` }), ...open.map(card)] : [el('p', { className: 'none', textContent: !d.on ? 'Off. Turn it on to get tasks you give Duet.' : `No tasks yet. Ask Duet to open a GitHub issue in ${d.repo} with a title that starts with "Duet:".` })]),
    ...(d.on ? [el('button', { className: 'quiet', textContent: 'Check now', onclick: act('check') })] : []));
}

function drawBoard() {
  const { board, reviews } = state.project;
  const change = (c) => post('/api/board', { change: c });
  const flow = { next: 'doing', doing: 'done', done: 'next' }, said = { next: 'Start', doing: 'Finish', done: 'Reopen' };
  const row = (i) => el('li', { data: { status: i.status } },
    el('button', { className: 'tick', textContent: i.status === 'done' ? '✓' : '', title: said[i.status], 'aria-label': `${said[i.status]}: ${i.text}`, onclick: () => change({ set: [{ id: i.id, status: flow[i.status] }] }) }),
    el('span', {}, i.text, el('small', { textContent: `${i.by === 'user' ? 'You' : nameOf(i.by)}, ${time(i.at)}` })), remove(i));
  const remove = (i) => el('button', { className: 'x', textContent: '×', title: 'Remove', 'aria-label': `Remove: ${i.text}`, onclick: () => change({ remove: [i.id] }) });
  const group = (title, status, none) => { const items = board.items.filter((i) => i.status === status); return el('div', {}, el('h3', { textContent: title }), items.length ? el('ul', {}, ...items.map(row)) : el('p', { className: 'none', textContent: none })); };
  const adder = (label, make) => { const input = el('input', { placeholder: label, 'aria-label': label, maxLength: 400 }); return el('form', { onsubmit: async (e) => { e.preventDefault(); if (input.value.trim() && await change(make(input.value))) input.value = ''; } }, input, el('button', { className: 'quiet', textContent: 'Add' })); };
  const past = reviews.filter((r) => r.status !== 'pending').slice(-10).reverse();
  const outcome = { approved: 'Approved', declined: 'Declined', changes: 'Changes asked', expired: 'Closed without an answer' };
  $('board').replaceChildren(
    el('div', {}, el('h2', { textContent: 'Project board' }), el('p', { className: 'none', textContent: board.goal || 'Every agent reads this before it starts.' })),
    el('div', { className: 'row' }, el('button', { className: 'quiet', textContent: 'Open folder', title: state.project.path, onclick: () => post('/api/project/show') }), el('button', { className: 'quiet', textContent: 'Remove project', onclick: () => confirm(`Take ${state.project.name} off the list? Its files stay in their folder. Adding that folder again brings the chats back.`) && post('/api/project/remove') })),
    duetBox, group('Doing now', 'doing', 'Nothing in progress.'),
    el('div', {}, group('Up next', 'next', 'Add the first thing you want done.'), adder('Add something to do', (text) => ({ add: [{ text, status: 'next' }] }))),
    group('Done', 'done', 'Finished work shows up here.'),
    el('div', {}, el('h3', { textContent: 'Decisions' }), board.decisions.length ? el('ul', {}, ...board.decisions.map((d) => el('li', {}, el('span', { textContent: '' }), el('span', { textContent: d.text }), remove(d)))) : null, adder('Add a decision', (text) => ({ decisions: [text] }))),
    ...(past.length ? [el('details', { className: 'past' }, el('summary', { textContent: 'Past reviews' }), el('ul', {}, ...past.map((r) => el('li', { textContent: `${outcome[r.status]}: ${r.title}${r.note ? `. "${r.note}"` : ''}` }))))] : []));
}

function todayTotals() {
  const key = dayKey(new Date());
  return Object.values(state.usage.days[key] ?? {}).reduce((t, a) => ({ tokens: t.tokens + a.input + a.output + a.cacheRead + a.cacheWrite, turns: t.turns + a.turns }), { tokens: 0, turns: 0 });
}
// Once a window has reset, the old reading is wrong, so it stops being used.
function reading(who, name) { const w = state.usage.limits[who]?.[name]; return w && (!w.resetsAt || new Date(w.resetsAt) > new Date()) ? w : null; }
function drawUsage() {
  for (const [id, who, name, label] of [['limit-day', 'claude', 'fiveHour', 'Claude 5h'], ['limit-week', 'claude', 'week', 'Claude week'], ['astra-day', 'astra', 'fiveHour', 'Astra 5h'], ['astra-week', 'astra', 'week', 'Astra week']]) {
    $(id).hidden = who === 'astra' && !agent('astra')?.connected && !state.usage.limits.astra;
    const w = reading(who, name), bar = el('i');
    bar.style.width = `${Math.min(100, w?.percent ?? 0)}%`;
    $(id).title = w?.resetsAt ? `Resets ${new Date(w.resetsAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : `Shows after ${nameOf(who)} replies`;
    $(id).replaceChildren(el('span', { textContent: label }), el('u', {}, bar), el('b', { textContent: w ? `${Math.round(w.percent)}%` : '?' }));
  }
  const t = todayTotals();
  $('today').textContent = `${count(t.tokens)} tokens, ${t.turns} ${t.turns === 1 ? 'reply' : 'replies'} today`;
}

function drawBackup() {
  const b = state.backup, s = state.saved, line = $('backup'), bad = s?.error ?? (b?.on ? b.error : null);
  line.hidden = !s?.at && !bad; if (line.hidden) return;
  line.dataset.bad = !!bad; line.textContent = bad ? 'Backup needs a look' : `Backed up ${time(s.at)}`;
  line.title = bad ?? `Chats and project files are copied every 10 minutes, and before every change you approve, to ${s.to}.${b?.on ? ` Roblox games go to ${b.to}.` : ''} Press to do it now.`;
}
$('backup').onclick = async () => { const why = state.saved?.error; if (await post('/api/backup')) toast(why ? 'Backed up. The problem is gone.' : 'Everything is backed up.'); };

async function loadFiles() { try { const res = await fetch('/api/map'); if (res.ok) { stage.files((await res.json()).files); } } catch { /* the lost-connection message covers this */ } }

// Sound is off until asked for. The voice is one already on this computer, so nothing is sent anywhere.
let sound = false, audio, known = null;
function beep(...notes) {
  notes.forEach((hz, i) => {
    const t = audio.currentTime + i * 0.09, tone = audio.createOscillator(), level = audio.createGain();
    tone.type = 'triangle'; tone.frequency.value = hz;
    level.gain.setValueAtTime(0.0001, t); level.gain.exponentialRampToValueAtTime(0.09, t + 0.01); level.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    tone.connect(level).connect(audio.destination); tone.start(t); tone.stop(t + 0.25);
  });
}
// A soft key press: a tiny burst of noise for the snap and a low note for the body. Down and up sound a little different.
function click(up) {
  audio ??= new AudioContext(); audio.resume();
  const t = audio.currentTime, len = Math.floor(audio.sampleRate * 0.014), noise = audio.createBuffer(1, len, audio.sampleRate), bits = noise.getChannelData(0);
  for (let i = 0; i < len; i++) bits[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const snap = audio.createBufferSource(), band = audio.createBiquadFilter(), loud = audio.createGain(), body = audio.createOscillator(), low = audio.createGain();
  snap.buffer = noise; band.type = 'bandpass'; band.frequency.value = up ? 3600 : 2300; band.Q.value = 0.9; loud.gain.value = up ? 0.12 : 0.24;
  body.frequency.setValueAtTime(up ? 250 : 170, t); body.frequency.exponentialRampToValueAtTime(up ? 180 : 80, t + 0.05); low.gain.setValueAtTime(up ? 0.05 : 0.16, t); low.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  snap.connect(band).connect(loud).connect(audio.destination); body.connect(low).connect(audio.destination); snap.start(t); body.start(t); body.stop(t + 0.07);
}
window.speechSynthesis?.getVoices(); // the first ask only starts loading them
const voiceHere = () => window.speechSynthesis?.getVoices().filter((v) => v.localService && v.lang.startsWith('en')).sort((a, b) => b.lang.includes('GB') - a.lang.includes('GB'))[0];
function say(words) {
  const voice = voiceHere();
  if (!voice) return;
  const line = new SpeechSynthesisUtterance(words); line.voice = voice; line.rate = 1.05; line.pitch = 0.85; speechSynthesis.speak(line);
}
function announce(pending) {
  const ids = pending.map((p) => p.id);
  if (sound && known) for (const p of pending) if (!known.includes(p.id)) { beep(660, 880, 1320); say(`${nameOf(p.agent)} needs you.`); }
  known = ids;
}
// Reads replies that arrive after it was turned on, in the open project.
let aloud = 0;
function readAloud(project) {
  if (!aloud) return;
  const fresh = Object.values(project.rooms).flat().filter((m) => m.at > aloud && m.from !== 'user' && !m.kind).sort((a, b) => a.at - b.at);
  for (const m of fresh) {
    aloud = Math.max(aloud, m.at);
    const words = spoken(m.text.replace(/```[\s\S]*?(```|$)/g, ' There is code in the chat. ')).replace(/https?:\/\/\S+/g, 'a link').replace(/[*_`#>|]/g, '');
    say(`${nameOf(m.from)} says: ${words.length > 700 ? `${words.slice(0, 700)}. The rest is in the chat.` : words}`);
  }
}
const flip = (id, on) => $(id).setAttribute('aria-checked', on);
$('sound').onclick = () => {
  sound = !sound; flip('sound', sound);
  if (sound) { audio ??= new AudioContext(); audio.resume(); beep(440, 660, 880); say('Overmind online.'); } else window.speechSynthesis?.cancel();
};
flip('aloud', false);
$('aloud').onclick = () => {
  if (!aloud && !voiceHere()) return toast('No English voice was found on this computer. Try again in a moment.');
  aloud = aloud ? 0 : Date.now(); flip('aloud', !!aloud);
  if (!aloud) window.speechSynthesis?.cancel(); else say('I will read replies out loud.');
};
// These two are remembered on this computer. Both start on.
const kept = { glass: localStorage.getItem('glass') !== 'off', clicks: localStorage.getItem('clicks') !== 'off', dots: localStorage.getItem('dots') !== 'off' };
for (const id of ['glass', 'clicks', 'dots']) { flip(id, kept[id]); $(id).onclick = () => { kept[id] = !kept[id]; localStorage.setItem(id, kept[id] ? 'on' : 'off'); flip(id, kept[id]); document.body.classList.toggle('glass', kept.glass); stage.options.dots = kept.dots; stage.refresh(); }; }
document.body.classList.toggle('glass', kept.glass); stage.options.dots = kept.dots;
const pressed = (e) => { const b = e.target.closest?.('button, select, summary, [role=button]'); return kept.clicks && b && !b.disabled; };
addEventListener('pointerdown', (e) => pressed(e) && click(false)); addEventListener('pointerup', (e) => pressed(e) && click(true));
addEventListener('click', (e) => e.detail === 0 && e.isTrusted && pressed(e) && click(false)); // pressed with the keyboard
let cycled = 0;
for (const id of ['labels']) { flip(id, true); $(id).onclick = () => { stage.options[id] = !stage.options[id]; flip(id, stage.options[id]); stage.refresh(); }; }
flip('sound', false);
const nextForm = () => { cycled = 0; pickForm(keys[(keys.indexOf(stage.form) + 1) % keys.length]); };
$('stage').onclick = () => film || nextForm();
$('forms').append(...keys.map((id) => el('button', { textContent: FORMS[id][0], data: { form: id }, onclick: () => { cycled = 0; pickForm(id); } })));
pickForm(stage.form);
setInterval(() => { if (state && !document.hidden) { headline(); if (document.body.classList.contains('show') && !film && (cycled += 0.25) >= 9) nextForm(); } }, 250);

// The opening, made for recording: a black screen, the letter, then the dots build the ship while the camera moves in.
// The recordings: black, the letter, the card, then the scenes. Times are in milliseconds.
const REELS = {
  intro: { black: 2000, letter: {}, list: ['ship'] },
  /** Exactly 15 seconds, cut like a launch film: the letter, the ship, then one question per scene, told a word or two at a time around the screen, then a plain light page. It has its own music.
      Each line is [when, words, across %, down %]. */
  story: { black: 200, letter: { step: 13, read: 895, card: 1500 }, list: ['ship', 'brain', 'wheel', 'galaxy', 'helix', 'swarm', 'warp'],
    says: { ship: [[300, 'Can we', 30, 17], [800, 'cross', 66, 25], [1200, 'the unknown?', 50, 79]], brain: [[0, 'Can it', 30, 14], [500, 'think?', 66, 80]], wheel: [[0, 'Can code', 50, 50]], galaxy: [[0, 'reach', 28, 27], [500, 'the stars?', 62, 76]], helix: [[0, 'Can', 24, 20], [500, 'the incurable', 50, 50], [1000, 'be cured?', 66, 81]], swarm: [[0, 'Can many', 34, 13], [500, 'be one?', 62, 87]], warp: [[0, 'How far', 38, 36], [500, 'can it go?', 60, 64]] },
    hold: (id) => ({ ship: 2200, wheel: 500, helix: 1500, warp: 1300 })[id] ?? 1000, pace: { ship: 0.8, other: 0.13, snap: true, clean: true }, end: { open: 350, words: ['Ask', 'Build', 'Cure'], each: [400, 400, 500] }, music: '/story.m4a' },
};
let film = 0, reel = -1, kind = 'intro', due = 0, music = null;
function quiet() { music?.pause(); music = null; }
function cue(which = 'intro') {
  kind = which; reel = -1; $('cue').classList.add('wait'); $('cue').classList.remove('go', 'end'); $('cue-say').textContent = 'Getting it ready';
  $('says').textContent = ''; clearEnding(); quiet(); if (REELS[which].music) { music = new Audio(REELS[which].music); music.preload = 'auto'; }
  film += 1; stage.film(false); document.body.classList.remove('clean'); document.body.classList.add('film'); document.body.dataset.view = 'live'; $('boot').hidden = true; $('cue').hidden = false; show(true); pickForm('brain');
  const take = film; stage.prepare(REELS[kind].list, () => film === take).then((ready) => { if (!ready) return; $('cue').classList.remove('wait'); $('cue-say').textContent = 'Start your recording, then press Space.'; });
}
// Scenes change on a fixed schedule, so the length always comes out the same
function play(n) {
  const take = film, { list, hold, pace, says, end } = REELS[kind];
  $('says').replaceChildren(); document.body.classList.toggle('clean', Boolean(says));
  for (const [at, words, x, y] of says?.[list[n]] ?? []) { const put = () => { if (film !== take || reel !== n) return; const line = el('span', { textContent: words }); line.style.left = `${x}%`; line.style.top = `${y}%`; $('says').append(line); }; setTimeout(put, at); }
  if (n === list.length && end) return ending(take, end);
  if (n === list.length) { $('cue').hidden = false; $('cue').classList.add('end'); $('cue-say').textContent = 'overmind'; reel = -1; return; }
  reel = n; stage.film(true, pace); pickForm(list[n]); $('cue').hidden = true;
  if (hold) { due += hold(list[n]); if (end && n === list.length - 1) setTimeout(() => { if (film === take) $('end').hidden = false; }, due - performance.now() - end.open); setTimeout(() => film === take && play(n + 1), due - performance.now()); }
}
// A light page opens out of the last scene. One word changes, then the name.
function ending(take, { words, each }) {
  const star = $('end-burst'); star.width = star.height = 400; burst(star.getContext('2d'), 200, 200, 176, 0, '#d97757');
  let at = 0; words.forEach((word, i) => { setTimeout(() => { if (film === take) $('end-line').textContent = `${word} anything.`; }, at); at += each[i]; });
  setTimeout(() => { if (film === take) { $('end-line').textContent = ''; $('end-name').hidden = false; } }, at);
}
function clearEnding() { $('end').hidden = $('end-name').hidden = true; $('end-line').textContent = ''; }
function roll() {
  if (innerHeight < screen.height) document.documentElement.requestFullscreen?.().catch(() => {}); $('cue').classList.add('go'); music?.play().catch(() => {}); const take = film, { black, letter } = REELS[kind];
  setTimeout(() => { if (film !== take) return; boot(() => { if (film !== take) return; due = performance.now(); play(0); }, letter); $('cue').hidden = true; }, black);
}
function cut() { quiet(); clearEnding(); $('says').textContent = ''; film = 0; reel = -1; stage.film(false); document.body.classList.remove('film', 'clean'); if (!FORMS[stage.form]) pickForm('brain'); $('cue').hidden = $('boot').hidden = true; }
const waiting = () => !$('cue').hidden && !['go', 'wait', 'end'].some((c) => $('cue').classList.contains(c));
for (const b of $('record').querySelectorAll('button')) b.addEventListener('click', () => ($('record').open = false));
addEventListener('pointerdown', (e) => { if (!$('record').contains(e.target)) $('record').open = false; });
$('intro').onclick = () => cue(); $('story').onclick = () => cue('story'); $('cue').onclick = () => waiting() && roll();
addEventListener('keydown', (e) => { if (!film || e.repeat) return; if (e.key === ' ' && waiting()) { e.preventDefault(); roll(); } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) cue(kind); });

// How much of the current project's board is finished. When it goes up, the dots celebrate.
function shipped() { return { id: state?.project.id, n: state?.project.board.items.filter((i) => i.status === 'done').length ?? 0 }; }
// The start-up letter. It names the agents that are really connected.
function boot(done, { step = 38, read = 1900, card: shown = 2200 } = {}) {
  if (still.matches || (!done && (film || sessionStorage.getItem('booted')))) return done?.();
  sessionStorage.setItem('booted', '1');
  const names = state.agents.filter((a) => a.connected).map((a) => a.name), letter = `Dear human,\n\nYou say it once.\nThe whole team remembers.\n\nReady when you are,\n${film ? 'Overmind' : names.join(' and ')}`;
  const big = $('boot-burst'), small = $('card-burst'), card = document.querySelector('.card'), start = performance.now();
  let live = true, aim;
  const take = film, end = () => { if (!live) return; live = false; $('boot').hidden = true; removeEventListener('keydown', end); done?.(); };
  const page = $('letter').parentElement; page.style.transform = ''; $('letter').textContent = ''; $('boot').hidden = false; card.hidden = true; $('boot').onclick = done ? null : end; if (!done) addEventListener('keydown', end);
  for (const c of [big, small]) { c.width = c === big ? 900 : 200; c.height = c.width; }
  $('card-name').textContent = film ? 'Overmind' : state.project.name;
  burst(small.getContext('2d'), 100, 100, 88, 0, '#fff');
  const total = letter.length * step;
  (function frame() {
    if (!live || film !== take) return;
    const t = performance.now() - start, g = big.getContext('2d');
    if (t > total + read + shown) return end();
    if (t > total + read) card.hidden = false;
    else { g.clearRect(0, 0, 900, 900); burst(g, 450, 450, 400, t / 1100); $('letter').textContent = letter.slice(0, Math.floor(t / step)); const near = film ? Math.max(0, (t - total - read + 240) / 240) : 0; if (near && !page.style.transform) { const p = page.getBoundingClientRect(), w = $('letter').getBoundingClientRect(), size = parseFloat(getComputedStyle($('letter')).fontSize); aim = [w.left - p.left + size * 2.4, w.bottom - p.top - size * 0.7, innerWidth / 2 - w.left - size * 2.4, innerHeight / 2 - w.bottom + size * 0.7]; page.style.transformOrigin = `${aim[0]}px ${aim[1]}px`; } if (near) page.style.transform = `translate(${aim[2] * near ** 2}px, ${aim[3] * near ** 2}px) scale(${1 + near ** 3 * 4})`; } // rushes into the name just before the card
    requestAnimationFrame(frame);
  })();
}

function tabs() { document.querySelectorAll('[data-go]').forEach((b) => b.setAttribute('aria-current', b.dataset.go === document.body.dataset.view)); }
document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { document.body.dataset.view = b.dataset.go; tabs(); if (state) render(); }));
tabs();

const box = $('text');
const grow = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; };
box.oninput = () => { grow(); offer(); };
box.onkeydown = (e) => { if (choose(e)) return; if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); } };
// Type @ and pick who to ping. Arrows and Enter work, and so does a click.
let offered = [], chosen = 0;
const typed = () => box.value.slice(0, box.selectionStart).match(/(?:^|[^\w@])@([\w-]*)$/);
function offer() {
  const part = typed()?.[1].toLowerCase();
  offered = part === undefined || !state ? [] : [...state.agents.map((a) => ({ id: a.id, name: a.name, note: a.connected ? SAYS[a.status] : 'Not signed in', words: [a.id, ...(a.id === 'astra' ? ['chatgpt', 'codex', 'gpt'] : [])] })), { id: 'all', name: 'Everyone', note: 'All connected AIs', words: ['all', 'everyone'] }].filter((o) => o.words.some((w) => w.startsWith(part)));
  chosen = 0; drawOffer();
}
function drawOffer() {
  $('ping').hidden = !offered.length;
  $('ping').replaceChildren(...offered.map((o, i) => tint(el('button', { type: 'button', role: 'option', id: `ping-${o.id}`, 'aria-selected': i === chosen, onpointerdown: (e) => e.preventDefault(), onclick: () => take(o) }, el('b', { textContent: `@${o.id}` }), el('small', { textContent: `${o.name === 'Practice bot' || o.id === 'all' ? `${o.name}. ` : ''}${o.note}` })), o.id === 'all' ? 'user' : o.id)));
  if (offered.length) box.setAttribute('aria-activedescendant', `ping-${offered[chosen].id}`); else box.removeAttribute('aria-activedescendant');
}
function choose(e) {
  if (!offered.length || e.isComposing) return false;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') chosen = (chosen + (e.key === 'ArrowDown' ? 1 : -1) + offered.length) % offered.length;
  else if (e.key === 'Escape') offered = [];
  else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') { if (e.key === 'Enter' && typed()?.[1].toLowerCase() === offered[chosen].id) { offered = []; drawOffer(); return false; } e.preventDefault(); take(offered[chosen]); return true; }
  else return false;
  e.preventDefault(); e.stopPropagation(); drawOffer(); return true;
}
function take(o) {
  const end = box.selectionStart, start = end - typed()[1].length, after = box.value.slice(end);
  box.value = `${box.value.slice(0, start)}${o.id}${/^\s/.test(after) ? '' : ' '}${after}`; box.focus(); box.selectionStart = box.selectionEnd = start + o.id.length + 1;
  offered = []; drawOffer(); grow();
}
function ping(id) {
  const at = box.selectionStart ?? box.value.length, before = box.value.slice(0, at), gap = /[^\s]$/.test(before) ? ' ' : '';
  box.value = `${before}${gap}@${id ? `${id} ` : ''}${box.value.slice(at)}`; box.focus(); box.selectionStart = box.selectionEnd = at + gap.length + 1 + (id ? id.length + 1 : 0); grow(); offer();
}
$('at').onclick = () => ping('');
$('dig').onclick = () => { digging = !digging; drawDig(); box.focus(); };
$('open-links').onclick = () => { $('links-win').showModal(); const a = state.agents.find((x) => x.connectors); if (a?.connected && !(Date.now() - a.connectors.at < 600_000)) post('/api/connectors/check'); };
$('links-check').onclick = () => post('/api/connectors/check');
$('links-win').querySelector('.close').onclick = () => $('links-win').close();
box.onblur = () => { offered = []; drawOffer(); };
$('composer').onsubmit = async (e) => {
  e.preventDefault();
  const text = box.value, sentTo = room, media = trays.get(sentTo) ?? [], research = digging;
  if ((!text.trim() && !media.length) || $('send').disabled) return;
  if (loading) return toast('Still getting your files ready.');
  $('send').disabled = true;
  if (await post('/api/message', { roomId: sentTo, text, media, research })) { digging = false; drawDig(); drafts.delete(sentTo); trays.set(sentTo, (trays.get(sentTo) ?? []).filter((p) => !media.includes(p))); drawTray(); if (room === sentTo && box.value === text) { box.value = ''; grow(); } }
  $('send').disabled = false;
};
// Pictures and videos: the button, paste, or drop
const trays = new Map();
let loading = 0;
function drawTray() {
  const items = trays.get(room) ?? [];
  $('tray').hidden = !items.length && !loading;
  $('tray').replaceChildren(...items.map((p) => el('div', {}, el('img', { src: `/sent/${p.id}`, alt: p.name, title: p.name }), p.at !== undefined && el('small', { textContent: `${p.at.toFixed(1)}s` }),
    el('button', { type: 'button', textContent: '×', 'aria-label': `Remove ${p.name}`, onclick: () => { trays.set(room, items.filter((x) => x !== p)); drawTray(); } }))), ...(loading ? [el('span', { textContent: 'Getting it ready' })] : []));
}
async function attach(files) {
  const to = room;
  for (const file of files) {
    loading += 1; drawTray();
    try {
      const had = trays.get(to)?.length ?? 0, got = await prepare(file);
      if (had + got.length > 20) throw new Error('That is too many. Send up to 20 pictures at a time. A video counts as 4 to 10.');
      trays.set(to, [...trays.get(to) ?? [], ...got]);
    } catch (e) { toast(e instanceof TypeError ? 'The app stopped. Open Start Overmind again.' : e.message); }
    loading -= 1; drawTray();
  }
}
$('attach').onclick = () => $('files').click();
$('files').onchange = (e) => { attach([...e.target.files]); e.target.value = ''; };
box.onpaste = (e) => { const files = [...e.clipboardData.files]; if (files.length) { e.preventDefault(); attach(files); } };
const talk = document.querySelector('.talk'), carries = (e) => e.dataTransfer?.types.includes('Files');
// Anywhere on the page, so a near miss doesn't open the file instead of the app
addEventListener('dragover', (e) => { if (carries(e)) { e.preventDefault(); talk.classList.add('drop'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) talk.classList.remove('drop'); });
addEventListener('drop', (e) => { if (carries(e)) { e.preventDefault(); talk.classList.remove('drop'); attach([...e.dataTransfer.files]); } });

// Talk, then press again. The words land in the box so you can fix them before sending.
let taping = null;
const micSays = (words, on = false, off = false) => { $('mic').textContent = words; $('mic').setAttribute('aria-pressed', on); $('mic').disabled = off; };
async function endTalk() {
  const tape = taping; if (!tape) return;
  taping = null; micSays('Writing', false, true);
  if (!state.voiceReady) toast('First time: getting the free speech model, about 77 MB. It stays on this computer.');
  try {
    const words = await tape.stop();
    if (!words) throw new Error('I didn\'t catch any words. Try again.');
    if (tape.room === room) { box.value = [box.value.trimEnd(), words].filter(Boolean).join(' '); grow(); box.focus(); } else drafts.set(tape.room, [drafts.get(tape.room)?.trimEnd(), words].filter(Boolean).join(' '));
  } catch (e) { toast(e instanceof TypeError ? 'The app stopped. Open Start Overmind again.' : e.message); }
  micSays('Talk');
}
$('mic').onclick = async () => {
  if (taping) return endTalk();
  window.speechSynthesis?.cancel(); micSays('Talk', false, true);
  try { taping = Object.assign(await listen(120_000, endTalk), { room }); micSays('Listening, press when done', true); } catch (e) { micSays('Talk'); toast(e.message); }
};
$('stop').onclick = () => post('/api/stop');
$('project').onchange = (e) => post('/api/project/open', { projectId: e.target.value });
// Making a project. With none yet, this window stays open, because there is nothing else to show.
const picker = $('project-dialog');
$('add-project').onclick = () => { $('project-cancel').hidden = false; picker.showModal(); };
$('project-cancel').onclick = () => picker.close();
picker.addEventListener('cancel', (e) => { if (!state) e.preventDefault(); });
for (const [id, url] of [['new-form', '/api/project/new'], ['project-form', '/api/project/add']]) $(id).onsubmit = async (e) => {
  e.preventDefault(); const form = e.target;
  if (await post(url, Object.fromEntries(new FormData(form)))) { form.reset(); picker.close(); $('project-bad').textContent = ''; room = 'everyone'; if (state) render(); $('text').focus(); }
  else $('project-bad').textContent = $('toast').textContent; // the usual message would sit behind this window
};

function show(on) { if (!on && film) cut(); document.body.classList.toggle('show', on); $('leave').hidden = !on; if (!on && document.fullscreenElement) document.exitFullscreen(); }
$('show').onclick = () => { const on = !document.body.classList.contains('show'); show(on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); };
$('leave').onclick = () => show(false);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) show(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('show')) show(false); });

const events = new EventSource('/api/events');
let lost;
events.onmessage = (e) => {
  clearTimeout(lost);
  const d = JSON.parse(e.data);
  if (d.type === 'state' && !d.state.project) { if (state) return location.reload(); $('project-cancel').hidden = true; if (!picker.open) picker.showModal(); return; }
  if (d.type === 'state') { const first = !state, before = shipped(); state = d.state; render(); if (!first && !film && state.project.id === before.id && shipped().n > before.n) stage.win(); if (first) { if (Object.hasOwn(REELS, location.hash.slice(1))) cue(location.hash.slice(1)); else boot(); } } else if (state && d.type === 'delta') showDelta(d); else if (d.type === 'pulse') { stage.pulse(d); if (sound) { beep(d.kind === 'board' ? 990 : 520); if (d.agentId === 'duet') say('New task from Duet.'); } } else if (d.type === 'system') { diagrams.system(d.system); stage.cpu(d.system.cpu); }
};
events.onerror = () => { clearTimeout(lost); lost = setTimeout(() => toast('Lost touch with the app. Open Start Overmind again.'), 3000); };
setInterval(() => state && render(), 60_000);
