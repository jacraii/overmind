// Tasks from Claude Duet. Duet writes GitHub issues in one private repo; this reads them and posts results back.
// Nothing starts by itself: the user reads each task and presses Start.
import os from 'node:os';
import { execFile } from 'node:child_process';
import { applyBoardChange } from './board.mjs';
import { UserError } from './hub.mjs';

const QUERY = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){isPrivate issues(first:50,states:OPEN,orderBy:{field:CREATED_AT,direction:DESC}){totalCount nodes{number title body createdAt author{login __typename} labels(first:10){nodes{name}}}}}}`;
const run = (command, args, cwd) => new Promise((resolve, reject) => execFile(command, args, { cwd, windowsHide: true, timeout: 30_000, maxBuffer: 8e6 }, (error, out, err) => (error ? reject(Object.assign(error, { said: String(err) })) : resolve(out))));
const PREFIX = /^\s*duet\s*:\s*/i;

/** Where Duet leaves tasks: a private repo beside this one, so the code can be public. "me/app" gives "me/app-tasks". */
export const tasksRepo = (repo) => repo && `${repo}-tasks`;

/** The GitHub repo this folder was uploaded to, as "owner/name". */
export async function findRepo(folder) {
  try { return (await run('git', ['remote', 'get-url', 'origin'], folder)).trim().match(/github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/)?.[1] ?? null; } catch { return null; }
}

export class Duet {
  constructor(hub, { repo, gh = (args) => run('gh', args) }) {
    this.hub = hub; this.repo = repo; this.gh = gh; this.error = null; this.busy = null;
    this.data = hub.store.state.duet ??= { on: false, tasks: [], outbox: [], checkedAt: null };
    // Task numbers start again in another repo, so old ones would hide new ones.
    if (repo && this.data.repo !== repo) Object.assign(this.data, { repo, tasks: [], outbox: [], checkedAt: null });
    // Agents stop when the app closes, so a task can't still be running.
    for (const t of this.data.tasks) if (t.status === 'working') Object.assign(t, { status: 'new', note: 'The app closed before this finished.' });
    hub.duet = this;
    hub.on('task', (e) => this.#heard(e));
  }

  view() { return { on: this.data.on, repo: this.repo, error: this.error, checkedAt: this.data.checkedAt, tasks: this.data.tasks.filter((t) => t.status !== 'hidden') }; }

  start(every = 60_000) { this.timer = setInterval(() => this.sync(), every); this.timer.unref(); return this.sync(); }

  async act({ action, number, agentId, projectId }) {
    if (action === 'on' || action === 'off') {
      if (action === 'on' && !this.repo) throw new UserError('This folder isn\'t on GitHub yet, so there is nowhere for Duet to leave tasks.');
      this.data.on = action === 'on'; this.error = null; this.hub.changed();
      return this.sync();
    }
    if (action === 'check') return this.sync();
    const task = this.data.tasks.find((t) => t.number === number);
    if (!task) throw new UserError('That task is gone. It may have been closed on GitHub.');
    if (task.status === 'working') throw new UserError('An agent is already on that task.');
    if (action === 'hide') task.status = 'hidden';
    else if (action === 'done') {
      task.status = 'done';
      this.#move(task, 'done');
      this.#post(task, 'Marked done in Overmind.', true);
    } else if (action === 'start') {
      const agent = this.hub.agents.get(agentId), project = this.hub.project(projectId);
      if (!agent?.connected) throw new UserError('Pick an agent that is connected.');
      if (!project.board.items.some((i) => i.id === task.itemId)) {
        applyBoardChange(project.board, { add: [{ text: task.title, status: 'doing' }] }, 'duet');
        task.itemId = project.board.items.at(-1).id;
      } else applyBoardChange(project.board, { set: [{ id: task.itemId, status: 'doing' }] }, 'duet');
      Object.assign(task, { status: 'working', agent: agent.id, projectId: project.id, note: '', asked: false });
      this.#post(task, `${agent.name} started on this.${agent.practice ? ' This is a practice run, so no real work gets done.' : ''}`);
      this.hub.send(project.id, agent.id, `Task from Duet, #${task.number}: ${task.title}${task.text ? `\n\n${task.text}` : ''}`, { task: task.number });
    } else throw new UserError('That button isn\'t known.');
    this.hub.changed();
  }

  #heard({ number, event, agent, text = '', files = [], title }) {
    const task = this.data.tasks.find((t) => t.number === number);
    if (!task || task.status !== 'working') return;
    if (event === 'review') {
      if (!task.asked) this.#post(task, `${agent.name} is waiting for an answer at the computer: ${title}`);
      task.asked = true;
    } else {
      const ok = event === 'finished';
      Object.assign(task, { status: ok && !agent.practice ? 'finished' : 'new', note: ok ? agent.practice ? 'Practice run finished. No real work was done.' : `${agent.name} finished. Check it, then press Done.` : event === 'stopped' ? 'Stopped before finishing.' : `${agent.name} hit a problem.` });
      if (task.status === 'new') this.#move(task, 'next');
      this.#post(task, [ok ? agent.practice ? 'Practice run finished. No real work was done, so this is still waiting.' : `${agent.name} says it's finished. Waiting for a check at the computer.` : task.note, text && `> ${text.slice(0, 3000).replaceAll('\n', '\n> ')}`, files.length && `Files changed: ${files.slice(0, 30).join(', ')}`].filter(Boolean).join('\n\n'));
    }
    this.hub.changed();
  }

  #move(task, status) {
    const board = this.hub.store.state.projects[task.projectId]?.board;
    if (board) applyBoardChange(board, { set: [{ id: task.itemId, status }] }, 'duet');
  }

  #post(task, words, close = false) {
    // Folder names on this computer stay private, and nobody gets pinged by an @ in a reply.
    for (const [folder, name] of [[this.hub.store.state.projects[task.projectId]?.path, 'the project folder'], [os.homedir(), 'home']])
      if (folder) for (const form of [folder, folder.replaceAll('\\', '/'), folder.replaceAll('\\', '\\\\')]) words = words.replaceAll(form, name);
    this.data.outbox.push({ number: task.number, body: words.replaceAll('@', '@\u200b'), close });
    this.sync();
  }

  // One at a time. A call made during a sync gets a fresh one right after.
  sync() {
    if (this.busy) { this.again = true; return this.busy; }
    this.busy = this.#sync().finally(() => { this.busy = null; if (this.again) { this.again = false; return this.sync(); } });
    return this.busy;
  }

  async #sync() {
    if (!this.data.on || !this.repo) return;
    const before = JSON.stringify(this.view());
    try {
      const [owner, name] = this.repo.split('/');
      const found = JSON.parse(await this.gh(['api', 'graphql', '-f', `query=${QUERY}`, '-f', `owner=${owner}`, '-f', `name=${name}`])).data.repository;
      if (!found.isPrivate) throw new UserError('The GitHub repo is public, so Duet tasks are paused. Anyone could read the results.');
      this.#take(found.issues, owner);
      while (this.data.outbox.length) {
        const { number, body, close } = this.data.outbox[0], at = `repos/${this.repo}/issues/${number}`;
        await this.gh(['api', `${at}/comments`, '-f', `body=${body}`]);
        if (close) await this.gh(['api', '-X', 'PATCH', at, '-f', 'state=closed']);
        this.data.outbox.shift();
      }
      this.error = null; this.data.checkedAt = Date.now();
    } catch (e) {
      this.error = e instanceof UserError ? e.message : e.code === 'ENOENT' ? 'The GitHub tool (gh) isn\'t installed on this computer.' : /resolve to a Repository/i.test(e.said ?? '') ? `Make a private GitHub repo called ${this.repo} for Duet's tasks.` : /auth|401/i.test(e.said ?? '') ? 'GitHub needs you to sign in again. Run: gh auth login' : 'Couldn\'t reach GitHub. Trying again in a minute.';
    }
    this.hub.store.save();
    if (JSON.stringify(this.view()) !== before) this.hub.changed();
  }

  #take({ nodes, totalCount }, owner) {
    // Only the repo's owner and apps they installed, such as Duet, can hand out tasks.
    const mine = nodes.filter((i) => (PREFIX.test(i.title) || i.labels.nodes.some((l) => l.name.toLowerCase() === 'duet')) && (i.author?.login === owner || i.author?.__typename === 'Bot'));
    const open = new Set(nodes.map((i) => i.number)), tasks = this.data.tasks;
    for (const i of mine.reverse()) {
      const title = i.title.replace(PREFIX, '').trim().slice(0, 200) || 'Untitled task', text = String(i.body ?? '').trim().slice(0, 8000), old = tasks.find((t) => t.number === i.number);
      if (old) { if (old.status === 'new') Object.assign(old, { title, text }); continue; }
      tasks.push({ number: i.number, title, text, status: 'new', at: Date.parse(i.createdAt), note: '' });
      const project = this.hub.store.state.projects[this.hub.store.state.activeProjectId];
      if (project) this.hub.store.add(project, 'activity', { agent: 'duet', kind: 'board', text: `New task: ${title.slice(0, 150)}` });
      this.hub.emit('pulse', { agentId: 'duet', kind: 'board' });
    }
    // Closed on GitHub means finished there. With more than 50 open, a missing one may just be further down.
    if (totalCount <= nodes.length) for (const t of tasks) if (!open.has(t.number) && t.status !== 'working') { if (t.status !== 'done') this.#move(t, 'done'); t.status = t.status === 'hidden' ? 'gone' : 'done'; }
    const done = tasks.filter((t) => t.status === 'done').slice(-10);
    this.data.tasks = tasks.filter((t) => t.status !== 'gone' && (t.status !== 'done' || open.has(t.number) || done.includes(t)));
  }
}
