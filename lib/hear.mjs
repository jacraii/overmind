// Turns speech into text on this computer. It runs in its own process, which closes when idle to give the memory back.
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RATE = 16_000;
export const MOST = RATE * 2 * 125; // a little over two minutes
export function loudness(pcm) { let sum = 0; for (let i = 0; i + 1 < pcm.length; i += 2) sum += (pcm.readInt16LE(i) / 32768) ** 2; return Math.sqrt(sum / Math.max(1, pcm.length / 2)); }

export function createHearing(dir, { idle = 90_000, worker = fileURLToPath(new URL('./hear-worker.mjs', import.meta.url)) } = {}) {
  const mark = path.join(dir, 'ready');
  let child = null, timer, line = Promise.resolve();
  const stop = () => { child?.kill(); child = null; };
  process.once('exit', stop);
  const once = (pcm) => new Promise((resolve, reject) => {
    clearTimeout(timer);
    if (!child) { fs.mkdirSync(dir, { recursive: true }); child = fork(worker, [dir, fs.existsSync(mark) ? 'ready' : 'first'], { serialization: 'advanced', windowsHide: true, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], execArgv: [] }); }
    const mine = child, limit = setTimeout(() => done(new Error('That took too long. Try a shorter message.')), 240_000);
    const done = (error, text) => {
      clearTimeout(limit); mine.off('message', heard); mine.off('exit', gone);
      if (error) { if (child === mine) stop(); return reject(error); }
      fs.writeFileSync(mark, ''); timer = setTimeout(stop, idle); timer.unref(); resolve(text);
    };
    const heard = (m) => (m.error ? done(new Error(m.error)) : done(null, m.text));
    const gone = () => done(new Error('Voice typing stopped. Try again.'));
    mine.on('message', heard); mine.on('exit', gone); mine.on('error', () => {});
    mine.send(pcm, (e) => { if (e) gone(); });
  });
  return {
    ready: () => fs.existsSync(mark), stop,
    hear(pcm) { const next = line.then(() => once(pcm)); line = next.catch(() => {}); return next; },
  };
}
