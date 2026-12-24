// Keeps dated copies of your chats and your project files, outside the app folder, so nothing is lost by accident.
import fs from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Folders that a project can always make again, or that keep their own history
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.cache', '__pycache__', 'venv', '.venv', 'target']);
const PLACE = /\.rbxlx?$/i; // Roblox places have their own backup
const MOST = { files: 4000, bytes: 60 * 2 ** 20, one: 20 * 2 ** 20 };
const n = (v, l = 2) => String(v).padStart(l, '0');
const stamp = (d) => `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}-${n(d.getMinutes())}-${n(d.getSeconds())}-${n(d.getMilliseconds(), 3)}`;
const DATED = /^(\d{4}-\d\d-\d\d) \d\d-\d\d-\d\d-\d{3}(\.json)?$/;

/** A name that is safe to use for a folder on Windows, Mac and Linux. Empty if nothing usable is left. */
export function folderName(name) {
  const safe = String(name ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/^[. ]+|[. ]+$/g, '');
  return /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(safe) ? `${safe} project` : safe;
}

/** The newest saved chats that can still be read, for when the main file is damaged or missing. */
export function newestChats(to) {
  const dir = path.join(to, 'Chats');
  if (!existsSync(dir)) return null;
  for (const f of readdirSync(dir).filter((x) => DATED.test(x)).sort().reverse()) try { const s = JSON.parse(readFileSync(path.join(dir, f), 'utf8')); if (s?.projects) return s; } catch { /* try the one before it */ }
  return null;
}

// The newest copies stay, and so does the last one of each day.
async function trim(dir, newest, days) {
  const all = (await fs.readdir(dir)).filter((f) => DATED.test(f)).sort().reverse(), keep = new Set(all.slice(0, newest)), seen = new Set();
  for (const f of all) { const day = f.match(DATED)[1]; if (!seen.has(day) && seen.size < days) { seen.add(day); keep.add(f); } }
  for (const f of all) if (!keep.has(f)) await fs.rm(path.join(dir, f), { recursive: true, force: true });
}

async function walk(root) {
  const found = [], skipped = [], queue = [''];
  let bytes = 0;
  while (queue.length) {
    const dir = queue.shift();
    for (const e of await fs.readdir(path.join(root, dir), { withFileTypes: true })) {
      const name = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!SKIP.has(e.name)) queue.push(name); continue; }
      if (!e.isFile() || PLACE.test(e.name)) continue; // links are left out, so a copy never leaves the project
      const s = await fs.stat(path.join(root, name));
      if (s.size > MOST.one) { skipped.push(name); continue; }
      found.push({ name, size: s.size, at: s.mtimeMs }); bytes += s.size;
      if (found.length > MOST.files || bytes > MOST.bytes) return { big: true };
    }
  }
  return { found, skipped };
}
const markOf = (files) => createHash('sha256').update(files.map((f) => `${f.name}|${f.size}|${Math.round(f.at / 10)}`).sort().join('\n')).digest('hex');

export class Keeper {
  constructor({ store, to, onChange = () => {} }) { Object.assign(this, { store, to, onChange, at: 0, errors: new Map(), marks: new Map(), line: Promise.resolve() }); }

  start(every = 600_000) { this.run(); this.timer = setInterval(() => this.run(), every); this.timer.unref(); return this; }
  view() { return { at: this.at, error: [...this.errors.values()][0] ?? null, to: this.to }; }

  /** Copies the chats and every project that changed. */
  run() {
    return this.#queue(async () => {
      await this.#try('chats', () => this.#chats());
      const projects = Object.values(this.store.state.projects);
      for (const id of this.errors.keys()) if (id !== 'chats' && !projects.some((p) => p.id === id)) this.errors.delete(id);
      for (const p of projects) await this.#try(p.id, () => this.#files(p));
      if (projects.length) this.at = Date.now();
    });
  }
  /** Copies the chats and one project now. The hub calls this right before an approved change. */
  project(p) { return this.#queue(async () => { await this.#try('chats', () => this.#chats()); await this.#try(p.id, () => this.#files(p)); this.at = Date.now(); }); }

  // One copy at a time. A failed copy is shown on the screen and never stops the app.
  #queue(job) { const next = this.line.then(job); this.line = next.catch(() => {}); return next.finally(() => this.onChange()); }
  async #try(id, job) { try { await job(); this.errors.delete(id); } catch (e) { this.errors.set(id, id === 'chats' ? `Your chats could not be copied: ${e.message}` : e.said ?? `A project could not be copied: ${e.message}`); } }

  async #chats() {
    const dir = path.join(this.to, 'Chats'), text = JSON.stringify(this.store.state), mark = createHash('sha256').update(text).digest('hex');
    // An empty app must never push out copies of a full one.
    if (this.marks.get('chats') !== mark && Object.keys(this.store.state.projects).length) {
      await fs.mkdir(dir, { recursive: true });
      const file = path.join(dir, `${stamp(new Date())}.json`);
      await fs.writeFile(`${file}.part`, text); await fs.rename(`${file}.part`, file);
      this.marks.set('chats', mark); await trim(dir, 20, 60);
    }
    const media = path.join(path.dirname(this.store.file), 'media'), copies = path.join(dir, 'Pictures');
    if (!existsSync(media)) return;
    await fs.mkdir(copies, { recursive: true });
    const have = new Set(await fs.readdir(copies));
    for (const f of await fs.readdir(media)) if (!have.has(f) && statSync(path.join(media, f)).isFile()) await fs.copyFile(path.join(media, f), path.join(copies, f));
  }

  async #files(p) {
    if (!existsSync(p.path)) throw Object.assign(new Error('missing'), { said: `The folder of ${p.name} is missing.` });
    const { found, big } = await walk(p.path);
    if (big) throw Object.assign(new Error('big'), { said: `${p.name} is too big to copy automatically, so its files are not backed up here.` });
    if (!found.length) return;
    const mark = markOf(found), dir = path.join(this.to, 'Projects', `${folderName(p.name) || 'Project'} ${p.id}`);
    if (this.marks.get(p.id) === mark) return;
    await fs.mkdir(dir, { recursive: true });
    const last = (await fs.readdir(dir)).filter((f) => DATED.test(f)).sort().at(-1);
    if (last && markOf((await walk(path.join(dir, last))).found ?? []) === mark) { this.marks.set(p.id, mark); return; }
    const name = stamp(new Date()), part = path.join(dir, `${name}.part`);
    try {
      for (const f of found) {
        const to = path.join(part, f.name);
        await fs.mkdir(path.dirname(to), { recursive: true });
        await fs.copyFile(path.join(p.path, f.name), to); await fs.utimes(to, f.at / 1000, f.at / 1000);
      }
      await fs.rename(part, path.join(dir, name));
    } catch (e) { await fs.rm(part, { recursive: true, force: true }); throw e; }
    this.marks.set(p.id, mark); await trim(dir, 15, 14);
  }
}
