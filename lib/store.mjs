// Saves everything to one local JSON file. It stays on this computer.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// Never only digits, because JavaScript would move that project to the front of the list
export const newId = () => { const id = randomUUID().slice(0, 8); return /^\d+$/.test(id) ? newId() : id; };
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const KEEP = { messages: 500, activity: 200, work: 60, reviews: 100 };

export class Store {
  /** recover() can hand back an older copy when the main file is damaged or missing. */
  constructor(dir, { recover = () => null } = {}) {
    this.recover = recover;
    this.file = path.join(dir, 'state.json');
    fs.mkdirSync(dir, { recursive: true });
    this.state = this.#load();
  }

  #load() {
    const empty = { version: 1, activeProjectId: null, projects: {}, usage: { days: {}, limits: {} } };
    const open = (saved) => {
      const state = { ...empty, ...saved };
      // An agent waiting on a review can't survive a restart, so close those reviews honestly.
      for (const p of Object.values(state.projects))
        for (const r of p.reviews) if (r.status === 'pending') r.status = 'expired';
      return state;
    };
    const older = () => { const saved = this.recover(); if (saved) console.log('Your chats were brought back from the newest backup.'); return saved ? open(saved) : empty; };
    if (!fs.existsSync(this.file)) return older();
    try { return open(JSON.parse(fs.readFileSync(this.file, 'utf8'))); } catch {
      // Keep the unreadable file instead of overwriting someone's history.
      fs.renameSync(this.file, `${this.file}.damaged-${Date.now()}`);
      return older();
    }
  }

  save() {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 150);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    const tmp = `${this.file}.tmp`;
    // Virus scanners can hold the file for a moment. Try again instead of closing the app.
    try { fs.writeFileSync(tmp, JSON.stringify(this.state)); fs.renameSync(tmp, this.file); } catch (e) { console.error(`Could not save yet: ${e.message}`); this.timer = setTimeout(() => this.flush(), 1000); }
  }

  /** Takes a project off the list. Its files stay, and adding the same folder again brings its chats back. */
  removeProject(id) {
    const { [id]: gone, ...rest } = this.state.projects;
    if (!gone) return;
    this.state.projects = rest; (this.state.removed ??= {})[id] = gone;
    if (this.state.activeProjectId === id) this.state.activeProjectId = Object.keys(rest)[0] ?? null;
    this.save();
  }

  addProject(name, folder) {
    const same = (a, b) => a.toLowerCase() === b.toLowerCase(), back = Object.values(this.state.removed ?? {}).find((p) => same(p.path, folder));
    if (back) {
      delete this.state.removed[back.id]; this.state.projects[back.id] = back; this.state.activeProjectId = back.id;
      this.save(); return back;
    }
    const id = newId();
    this.state.projects[id] = {
      id, name, path: folder,
      board: { goal: '', items: [], decisions: [] },
      rooms: {}, sessions: {}, activity: [], reviews: [], work: [],
    };
    this.state.activeProjectId = id;
    this.save();
    return this.state.projects[id];
  }

  room(project, roomId) {
    return (project.rooms[roomId] ??= { seq: 0, messages: [], seen: {} });
  }

  addMessage(project, roomId, from, text, extra = {}) {
    const room = this.room(project, roomId);
    const message = { id: newId(), seq: ++room.seq, from, text, at: Date.now(), ...extra };
    const old = push(room.messages, message, KEEP.messages);
    // The chat shows the newest ones. Older ones move to a file of their own instead of being deleted.
    if (old.length) try { const dir = path.join(path.dirname(this.file), 'older'); fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, `${project.id} ${roomId}.jsonl`), old.map((m) => `${JSON.stringify(m)}\n`).join('')); } catch (e) { console.error(`Could not keep older messages: ${e.message}`); room.messages.unshift(...old); }
    this.save();
    return message;
  }

  add(project, list, entry) {
    const item = { id: newId(), at: Date.now(), ...entry };
    push(project[list], item, KEEP[list]);
    this.save();
    return item;
  }

  addUsage(agentId, u) {
    const day = (this.state.usage.days[today()] ??= {});
    const t = (day[agentId] ??= { turns: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costEstimate: 0 });
    t.turns += 1;
    for (const k of ['input', 'output', 'cacheRead', 'cacheWrite', 'costEstimate']) t[k] += u[k] || 0;
    this.save();
  }
}

function push(list, item, max) {
  list.push(item);
  return list.length > max ? list.splice(0, list.length - max) : [];
}
