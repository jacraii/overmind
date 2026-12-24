// Keeps dated copies of Roblox place files outside the game's own folder, so one bad save can't lose the game.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const PLACE = /\.rbxlx?$/i, KEEP = 30;
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const stamp = (d) => { const n = (v) => String(v).padStart(2, '0'); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}-${n(d.getMinutes())}-${n(d.getSeconds())}`; };
const DATED = / \d{4}-\d\d-\d\d \d\d-\d\d-\d\d(\.rbxlx?)$/i;

export class Backup {
  /** folders() lists where to look. autosaves is Roblox Studio's own recovery folder. */
  constructor({ folders, autosaves, to, onChange = () => {} }) { Object.assign(this, { folders, autosaves, to, onChange, at: 0, count: 0, error: null }); }

  start(every = 600_000) { this.run(); this.timer = setInterval(() => this.run(), every); this.timer.unref(); return this; }
  run() { return (this.going ??= this.#run().finally(() => { this.going = null; this.onChange(); })); }
  view() { return { on: this.count > 0 || !!this.error, at: this.at, count: this.count, error: this.error, to: this.to }; }

  async #run() {
    try {
      const wanted = [];
      for (const folder of new Set(this.folders())) wanted.push(...await places(folder));
      if (wanted.length && this.autosaves) wanted.push(...await places(this.autosaves).catch(() => []));
      this.count = wanted.length;
      for (const file of wanted) await this.#copy(file);
      this.error = null; this.at = Date.now();
    } catch (e) { this.error = e.code === 'ENOENT' ? `A game folder is missing: ${e.path}` : e.message; }
  }

  async #copy(file) {
    const { mtime, mtimeMs, size } = await fs.stat(file);
    if (!size || Date.now() - mtimeMs < 5000) return; // Still being saved. The next round gets it.
    const ext = path.extname(file), base = path.basename(file, ext), name = `${base} ${stamp(mtime)}${ext}`, target = path.join(this.to, name);
    await fs.mkdir(this.to, { recursive: true });
    const mine = (await fs.readdir(this.to)).filter((f) => DATED.test(f) && f.replace(DATED, '$1') === base + ext).sort();
    if (mine.includes(name)) return;
    const bytes = await fs.readFile(file), mark = sha(bytes);
    if (mine.length && sha(await fs.readFile(path.join(this.to, mine.at(-1)))) === mark) return;
    await fs.writeFile(`${target}.part`, bytes);
    if (sha(await fs.readFile(`${target}.part`)) !== mark) throw new Error(`The backup of ${base} didn't match, so it was not kept.`);
    await fs.rename(`${target}.part`, target);
    for (const old of [...mine, name].sort().slice(0, -KEEP)) await fs.unlink(path.join(this.to, old));
  }
}

const places = async (folder) => (await fs.readdir(folder, { withFileTypes: true })).filter((f) => f.isFile() && PLACE.test(f.name)).map((f) => path.join(folder, f.name));
