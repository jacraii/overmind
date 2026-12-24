// Saves everything to one local JSON file. It stays on this computer.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const newId = () => randomUUID().slice(0, 8);
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const KEEP = { messages: 500, activity: 200, work: 60, reviews: 100 };

export class Store {
  constructor(dir) {
    this.file = path.join(dir, 'state.json');
    fs.mkdirSync(dir, { recursive: true });
    this.state = this.#load();
  }

  #load() {
    const empty = { version: 1, activeProjectId: null, projects: {}, usage: { days: {}, limits: {} } };
    if (!fs.existsSync(this.file)) return empty;
    try {
      const state = { ...empty, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
      // An agent waiting on a review can't survive a restart, so close those reviews honestly.
      for (const p of Object.values(state.projects))
        for (const r of p.reviews) if (r.status === 'pending') r.status = 'expired';
      return state;
    } catch {
      // Keep the unreadable file instead of overwriting someone's history.
      fs.renameSync(this.file, `${this.file}.damaged-${Date.now()}`);
      return empty;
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

  addProject(name, folder) {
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
    push(room.messages, message, KEEP.messages);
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
  if (list.length > max) list.splice(0, list.length - max);
}
