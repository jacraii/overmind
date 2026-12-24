// Pictures you attach, and pictures or videos agents leave in the project.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { stat } from 'node:fs/promises';
import { listFiles } from './system.mjs';
import { inside } from './look.mjs';

export const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm' };
const SHOWN = /\.(png|jpe?g|webp|gif|mp4|webm)$/i, SAVED = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;
export const typeOf = (file) => TYPES[path.extname(file).slice(1).toLowerCase()];

/** Checks what the bytes really are, not what they claim to be. */
export function kindOf(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return 'png';
  if (b.length > 24 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 24 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}
export function savePicture(dir, bytes) {
  const kind = kindOf(bytes);
  if (!kind) return null;
  fs.mkdirSync(dir, { recursive: true });
  const id = `${randomUUID()}.${kind}`;
  fs.writeFileSync(path.join(dir, id), bytes);
  return id;
}
export function savedPicture(dir, id) {
  const file = SAVED.test(id) && path.join(dir, id);
  return file && fs.existsSync(file) ? file : null;
}

/** Every picture and video in the project. Comparing two of these finds new ones, even copies that keep an old date. */
export async function mediaIn(root) {
  const { files } = await listFiles(root, { maxFiles: 2000, maxFolders: 1500, only: SHOWN }), found = new Map();
  for (const file of files) { const s = await stat(path.join(root, file)).catch(() => null); if (s?.size) found.set(file, `${s.size} ${s.mtimeMs}`); }
  return found;
}
export const newIn = (before, after) => [...after].filter(([file, mark]) => before.get(file) !== mark).map(([file]) => file).slice(-8);
export const projectMedia = (root, file) => (SHOWN.test(file) ? inside(root, file) : Promise.reject(new Error('Not a picture or video.')));

/** Sends a file, in pieces when asked, so videos can be skipped through. */
export function sendFile(req, res, file, headers) {
  const { size } = fs.statSync(file), m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let from = 0, to = size - 1;
  if (m && (m[1] || m[2])) {
    if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, size - Number(m[2]));
    if (from > to) { res.writeHead(416, { ...headers, 'content-range': `bytes */${size}` }); return res.end(); }
  }
  res.writeHead(m ? 206 : 200, { ...headers, 'content-type': typeOf(file), 'accept-ranges': 'bytes', 'content-length': to - from + 1, ...(m ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) });
  const stream = fs.createReadStream(file, { start: from, end: to });
  stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy());
  return stream.pipe(res);
}
