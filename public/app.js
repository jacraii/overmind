import { createStage, SAYS, still } from '/stage.js';
import { createDiagrams } from '/diagrams.js';

const $ = (id) => document.getElementById(id);
const stage = createStage($('stage')), diagrams = createDiagrams();
let state, room = 'everyone', live = null;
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
const tint = (node, id) => { node.style.setProperty('--c', id === 'user' ? 'var(--yellow)' : `var(--${id}, var(--ice))`); return node; };

async function post(url, body = {}) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId: state?.project?.id, ...body }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    $('toast').hidden = true;
    return true;
  } catch (e) { toast(e instanceof TypeError ? 'The app stopped. Open Start Command Center again.' : e.message); return false; }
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
const inline = (s) => s.split(/(`[^`]+`|\*\*[^*]+\*\*)/).filter(Boolean).map((t) =>
  t.length > 2 && t.startsWith('`') ? el('code', { textContent: t.slice(1, -1) }) : t.length > 4 && t.startsWith('**') ? el('strong', { textContent: t.slice(2, -2) }) : t);

const agent = (id) => state.agents.find((a) => a.id === id);
const nameOf = (id) => (id === 'user' ? 'You' : agent(id)?.name ?? id);
const time = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const count = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString());

// Redraw a section only when its data changed, so typing is never interrupted.
const drawn = {};
function when(key, data, fn) { const sig = JSON.stringify(data); if (drawn[key] !== sig) { drawn[key] = sig; fn(); } }

function render() {
  const { project, agents, usage } = state;
  const pending = project.reviews.filter((r) => r.status === 'pending');
  when('projects', [state.projects, project.id], () => $('project').replaceChildren(...state.projects.map((p) => el('option', { value: p.id, textContent: p.name, selected: p.id === project.id, title: p.path }))));
  when('rooms', [agents, room], drawRooms);
  when('messages', [project.id, room, project.rooms[room]], drawMessages);
  when('reviews', pending, () => drawReviews(pending));
  when('board', [project.id, project.board, project.reviews.filter((r) => r.status !== 'pending')], drawBoard);
  when('usage', [usage, agents.map((a) => a.connected), Math.floor(Date.now() / 60000)], drawUsage);
  when('activity', project.activity, () => $('activity').replaceChildren(...project.activity.slice(-6).map((a) => { const li = tint(el('li', {}, el('b', { textContent: nameOf(a.agent) }), ` ${a.text}`), a.agent); return li; })));
  when('stage', [agents, project.board.items, usage.limits], () => stage.update({ agents, items: project.board.items, limits: { day: reading('fiveHour')?.percent, week: reading('week')?.percent } }));
  when('diagrams', state, () => diagrams.update(state));
  when('files', [project.id, project.path, !!project.turn], loadFiles);
  announce(pending);

  const waiting = agents.find((a) => a.status === 'waiting'), working = agents.find((a) => a.status === 'working');
  document.querySelector('.stage').dataset.mood = waiting ? 'waiting' : 'calm';
  $('headline').textContent = waiting ? `${waiting.name} needs you` : working ? `${working.name} is working` : 'All quiet';
  const left = project.board.items.filter((i) => i.status !== 'done').length;
  $('subline').textContent = waiting ? pending.at(-1)?.title ?? '' : working ? project.activity.at(-1)?.text ?? '' : left ? `${left} ${left === 1 ? 'thing' : 'things'} left on the board` : 'The board is clear';
  $('stop').hidden = !project.turn;
  $('tab-count').textContent = pending.length || '';
  document.title = pending.length ? `(${pending.length}) Needs you` : 'AI Command Center';
  const box = $('text');
  box.placeholder = room === 'everyone' ? innerWidth < 600 ? 'Message everyone' : 'Message everyone, or type @claude' : `Message ${nameOf(room)}`;
}

function drawRooms() {
  const real = state.agents.filter((a) => a.connected && !a.practice).length;
  const entry = (id, name, note, status) => tint(el('button', { className: 'room', 'aria-current': room === id, data: { status }, onclick: () => { drafts.set(room, $('text').value); room = id; $('text').value = drafts.get(id) ?? ''; grow(); document.body.dataset.view = 'chat'; tabs(); render(); } },
    el('span', {}, el('strong', { textContent: name }), el('small', { textContent: note }))), id === 'everyone' ? 'user' : id);
  $('rooms').replaceChildren(entry('everyone', 'Everyone', real ? `${real} connected` : 'Practice bot answers for now', 'idle'),
    ...state.agents.map((a) => entry(a.id, a.name, a.practice && a.status === 'idle' ? a.maker : SAYS[a.status], a.status)));
}

function drawMessages() {
  const box = $('messages');
  const list = state.project.rooms[room] ?? [];
  live = null;
  if (!list.length) {
    const a = agent(room), off = a && !a.connected;
    return box.replaceChildren(el('div', { className: 'empty' },
      el('h2', { textContent: off ? `${a.name} isn't connected` : room === 'everyone' ? 'Talk to all your agents here' : `Chat with ${nameOf(room)}` }),
      el('p', { textContent: off ? a.setup : a?.practice ? 'A scripted bot for trying the three review buttons. It isn\'t AI and changes no files.' : 'Every agent reads the project board first, so you never have to repeat what another one did.' }),
      off && a.id === 'claude' && el('button', { textContent: 'Check again', onclick: async (e) => { e.target.disabled = true; e.target.textContent = 'Checking'; await post('/api/agents/check'); e.target.disabled = false; e.target.textContent = 'Check again'; } })));
  }
  box.replaceChildren(...list.map((m) => {
    const used = m.usage && `${count((m.usage.input || 0) + (m.usage.output || 0) + (m.usage.cacheRead || 0) + (m.usage.cacheWrite || 0))} tokens`;
    const meta = [m.files?.length && `Changed ${m.files.join(', ')}`, used].filter(Boolean).join('. ');
    return tint(el('article', { className: `msg ${m.from === 'user' ? 'user' : ''} ${m.kind ?? ''}` },
      el('div', { className: 'who' }, nameOf(m.from), el('time', { textContent: time(m.at) })),
      el('div', { className: 'body' }, format(m.text)), meta && el('div', { className: 'meta', textContent: meta })), m.from);
  }));
  box.scrollTop = box.scrollHeight;
}

function showDelta(d) {
  if (d.projectId !== state.project.id || d.roomId !== room) return;
  const box = $('messages');
  if (!live?.node.isConnected) {
    live = { text: '', body: el('div', { className: 'body' }) };
    live.node = tint(el('article', { className: 'msg' }, el('div', { className: 'who', textContent: nameOf(d.agentId) }), live.body), d.agentId);
    box.append(live.node);
  }
  const follow = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  live.text += d.text;
  live.body.replaceChildren(format(live.text));
  if (follow) box.scrollTop = box.scrollHeight;
}

function drawReviews(pending) {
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
    group('Doing now', 'doing', 'Nothing in progress.'),
    el('div', {}, group('Up next', 'next', 'Add the first thing you want done.'), adder('Add something to do', (text) => ({ add: [{ text, status: 'next' }] }))),
    group('Done', 'done', 'Finished work shows up here.'),
    el('div', {}, el('h3', { textContent: 'Decisions' }), board.decisions.length ? el('ul', {}, ...board.decisions.map((d) => el('li', {}, el('span', { textContent: '' }), el('span', { textContent: d.text }), remove(d)))) : null, adder('Add a decision', (text) => ({ decisions: [text] }))),
    ...(past.length ? [el('details', { className: 'past' }, el('summary', { textContent: 'Past reviews' }), el('ul', {}, ...past.map((r) => el('li', { textContent: `${outcome[r.status]}: ${r.title}${r.note ? `. "${r.note}"` : ''}` }))))] : []));
}

function todayTotals() {
  const d = new Date(), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return Object.values(state.usage.days[key] ?? {}).reduce((t, a) => ({ tokens: t.tokens + a.input + a.output + a.cacheRead + a.cacheWrite, turns: t.turns + a.turns }), { tokens: 0, turns: 0 });
}
// Once a window has reset, the old reading is wrong, so it stops being used.
function reading(name) { const w = state.usage.limits.claude?.[name]; return w && (!w.resetsAt || new Date(w.resetsAt) > new Date()) ? w : null; }
function drawUsage() {
  for (const [id, name, label] of [['limit-day', 'fiveHour', 'Claude, 5 hours'], ['limit-week', 'week', 'Claude, week']]) {
    const w = reading(name);
    const resets = w?.resetsAt && new Date(w.resetsAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    $(id).replaceChildren(el('b', { textContent: w ? `${Math.round(w.percent)}%` : '?' }), el('small', { textContent: label }), el('small', { textContent: !w ? 'Shows after a reply' : resets ? `Resets ${resets}` : 'used' }));
  }
  const t = todayTotals();
  $('today').replaceChildren(el('b', { textContent: count(t.tokens) }), el('small', { textContent: 'tokens today' }), el('small', { textContent: `${t.turns} ${t.turns === 1 ? 'reply' : 'replies'}` }));
}

async function loadFiles() { try { const res = await fetch('/api/map'); if (res.ok) diagrams.files(await res.json()); } catch { /* the lost-connection message covers this */ } }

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
function say(words) {
  const voice = window.speechSynthesis?.getVoices().filter((v) => v.localService && v.lang.startsWith('en')).sort((a, b) => b.lang.includes('GB') - a.lang.includes('GB'))[0];
  if (!voice) return;
  const line = new SpeechSynthesisUtterance(words); line.voice = voice; line.rate = 1.05; line.pitch = 0.85; speechSynthesis.speak(line);
}
function announce(pending) {
  const ids = pending.map((p) => p.id);
  if (sound && known) for (const p of pending) if (!known.includes(p.id)) { beep(660, 880, 1320); say(`${nameOf(p.agent)} needs you.`); }
  known = ids;
}
$('sound').onclick = () => {
  sound = !sound; $('sound').setAttribute('aria-pressed', sound); $('sound').textContent = sound ? 'Sound on' : 'Sound off';
  if (sound) { audio ??= new AudioContext(); audio.resume(); beep(440, 660, 880); say('Command center online.'); } else window.speechSynthesis?.cancel();
};

const tick = () => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }); };
tick(); setInterval(tick, 1000);

// The start-up screen lists what really loaded.
function boot() {
  if (still.matches || sessionStorage.getItem('booted')) return;
  sessionStorage.setItem('booted', '1');
  const { project, agents } = state, items = project.board.items.length;
  const lines = [['Project', project.name, true], ['Board', `${items} ${items === 1 ? 'item' : 'items'}`, true], ...agents.map((a) => [a.name, a.connected ? 'Ready' : 'Not connected', a.connected]), ['Usage readings', reading('fiveHour') ? 'Live' : 'None yet', !!reading('fiveHour')], ['Command center', 'Online', true]];
  const timers = [], end = () => { timers.forEach(clearTimeout); $('boot').hidden = true; removeEventListener('keydown', end); };
  $('boot-lines').replaceChildren(); $('boot').hidden = false; $('boot').onclick = end; addEventListener('keydown', end);
  lines.forEach(([name, status, ok], i) => timers.push(setTimeout(() => $('boot-lines').append(el('li', {}, el('span', { textContent: name }), el('b', { textContent: status, className: ok ? '' : 'off' }))), 120 + i * 190)));
  timers.push(setTimeout(end, 700 + lines.length * 190));
}

function tabs() { document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.go === document.body.dataset.view)); }
document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { document.body.dataset.view = b.dataset.go; tabs(); }));
tabs();

const box = $('text');
const grow = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; };
box.oninput = grow;
box.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); } };
$('composer').onsubmit = async (e) => {
  e.preventDefault();
  const text = box.value, sentTo = room;
  if (!text.trim() || $('send').disabled) return;
  $('send').disabled = true;
  if (await post('/api/message', { roomId: sentTo, text })) { drafts.delete(sentTo); if (room === sentTo && box.value === text) { box.value = ''; grow(); } }
  $('send').disabled = false;
};
$('stop').onclick = () => post('/api/stop');
$('project').onchange = (e) => post('/api/project/open', { projectId: e.target.value });
$('add-project').onclick = () => $('project-dialog').showModal();
$('project-cancel').onclick = () => $('project-dialog').close();
$('project-form').onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target); if (await post('/api/project/add', { path: f.get('path'), name: f.get('name') })) { e.target.reset(); $('project-dialog').close(); } else $('project-dialog').close(); };

const show = (on) => { document.body.classList.toggle('show', on); $('show').textContent = on ? 'Exit' : 'Show mode'; if (!on && document.fullscreenElement) document.exitFullscreen(); };
$('show').onclick = () => { const on = !document.body.classList.contains('show'); show(on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) show(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('show')) show(false); });

const events = new EventSource('/api/events');
let lost;
events.onmessage = (e) => {
  clearTimeout(lost);
  const d = JSON.parse(e.data);
  if (d.type === 'state') { const first = !state; state = d.state; render(); if (first) boot(); } else if (state && d.type === 'delta') showDelta(d); else if (d.type === 'pulse') { stage.pulse(d); diagrams.pulse(d); if (sound) beep(d.kind === 'board' ? 990 : 520); } else if (d.type === 'system') diagrams.system(d.system);
};
events.onerror = () => { clearTimeout(lost); lost = setTimeout(() => toast('Lost touch with the app. Open Start Command Center again.'), 3000); };
setInterval(() => state && render(), 60_000);
