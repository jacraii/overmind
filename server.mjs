// Serves the screen to this computer only. It can run agents, so it refuses other sites and devices.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Store } from './lib/store.mjs';
import { Hub, UserError } from './lib/hub.mjs';
import { Duet, findRepo, tasksRepo } from './lib/duet.mjs';
import { projectMedia, savePicture, savedPicture, sendFile } from './lib/media.mjs';
import { MOST, createHearing, loudness } from './lib/hear.mjs';
import { Backup } from './lib/backup.mjs';
import { Keeper, folderName, newestChats } from './lib/keep.mjs';
import { applyBoardChange } from './lib/board.mjs';
import { createMonitor, listFiles } from './lib/system.mjs';
import { createClaude } from './lib/agents/claude.mjs';
import { createCodex } from './lib/agents/codex.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FONTS = path.join(ROOT, 'node_modules');
const FILES = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/attach.js': ['public/attach.js', 'text/javascript; charset=utf-8'],
  '/links.js': ['public/links.js', 'text/javascript; charset=utf-8'],
  '/windows.js': ['public/windows.js', 'text/javascript; charset=utf-8'],
  '/painting.jpg': ['public/painting.jpg', 'image/jpeg'],
  '/glass.jpg': ['public/glass.jpg', 'image/jpeg'],
  '/story.m4a': ['public/story.m4a', 'audio/mp4'],
  '/diagrams.js': ['public/diagrams.js', 'text/javascript; charset=utf-8'],
  '/forms.js': ['public/forms.js', 'text/javascript; charset=utf-8'],
  '/scenes.js': ['public/scenes.js', 'text/javascript; charset=utf-8'],
  '/points.js': ['public/points.js', 'text/javascript; charset=utf-8'],
  '/sea.js': ['public/sea.js', 'text/javascript; charset=utf-8'],
  '/stage.js': ['public/stage.js', 'text/javascript; charset=utf-8'],
  '/grotesk.woff2': [path.join(FONTS, '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2'), 'font/woff2'],
  '/mono.woff2': [path.join(FONTS, '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'), 'font/woff2'],
  '/crt.woff2': [path.join(FONTS, '@fontsource/vt323/files/vt323-latin-400-normal.woff2'), 'font/woff2'],
};
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store',
};

const showFolder = (folder) => execFile(process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open', [folder], () => {});

/** New projects are made inside `projects`. */
export function createServer(hub, { port, projects = path.join(ROOT, '..'), show = showFolder }) {
  const own = () => [`127.0.0.1:${port()}`, `localhost:${port()}`];
  const screens = new Set();
  const push = (type, data) => { for (const res of screens) res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`); };
  let timer;
  hub.on('change', () => { timer ??= setTimeout(() => { timer = null; push('state', { state: hub.snapshot() }); }, 60); });
  hub.on('delta', (d) => push('delta', d));
  hub.on('pulse', (p) => push('pulse', p));

  const read = createMonitor();
  setInterval(() => { if (screens.size) push('system', { system: read() }); }, 2000).unref();

  const actions = {
    '/api/message': (b) => { hub.send(b.projectId, b.roomId, b.text, { media: b.media, research: b.research === true }); },
    '/api/stop': (b) => hub.stop(b.projectId),
    '/api/review': (b) => hub.decide(b.projectId, b.reviewId, b.decision, b.note),
    '/api/board': (b) => hub.editBoard(b.projectId, b.change ?? {}),
    '/api/duet': (b) => { if (!hub.duet) throw new UserError('The Duet link isn\'t running.'); return hub.duet.act(b); },
    '/api/agents/check': async () => { await Promise.all([...hub.agents.values()].map((a) => a.refresh())); hub.changed(); },
    '/api/agents/signin': (b) => hub.signIn(b.agentId, b.code),
    '/api/agents/signin/stop': (b) => hub.stopSignIn(b.agentId),
    '/api/connectors/check': () => hub.checkConnectors(),
    '/api/connectors/set': (b) => hub.setConnector(String(b.name), b.on === true),
    '/api/backup': async () => { if (!hub.backup) throw new UserError('Backups aren\'t running.'); await Promise.all([hub.backup.run(), hub.keeper?.run()]); const bad = hub.backup.error ?? hub.keeper?.view().error; if (bad) throw new UserError(bad); },
    '/api/project/new': (b) => {
      const name = String(b.name ?? '').trim().slice(0, 60), folder = path.join(projects, folderName(name)), goal = String(b.goal ?? '').trim();
      if (!folderName(name)) throw new UserError('Give your project a name first.');
      if (fs.existsSync(folder) && (!fs.statSync(folder).isDirectory() || fs.readdirSync(folder).length)) throw new UserError(`There is already something called ${path.basename(folder)}. Pick another name, or add that folder instead.`);
      fs.mkdirSync(folder, { recursive: true });
      const same = Object.values(hub.store.state.projects).find((p) => p.path.toLowerCase() === folder.toLowerCase()), project = same ?? hub.store.addProject(name, folder);
      hub.store.state.activeProjectId = project.id;
      if (goal) applyBoardChange(project.board, { goal }, 'user');
      hub.changed();
    },
    '/api/project/remove': (b) => hub.removeProject(b.projectId),
    '/api/project/show': (b) => { const p = hub.project(b.projectId); if (!fs.existsSync(p.path)) throw new UserError('That folder is missing.'); show(p.path); },
    '/api/project/add': (b) => {
      const folder = path.resolve(String(b.path ?? '').trim().replace(/^"|"$/g, ''));
      if (!b.path?.trim() || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new UserError('That folder was not found. Copy its full path from File Explorer.');
      const same = Object.values(hub.store.state.projects).find((p) => p.path.toLowerCase() === folder.toLowerCase());
      if (same) hub.store.state.activeProjectId = same.id;
      else hub.store.addProject(String(b.name ?? '').trim().slice(0, 60) || path.basename(folder), folder);
      hub.changed();
    },
    '/api/project/open': (b) => { hub.store.state.activeProjectId = hub.project(b.projectId).id; hub.changed(); },
  };

  // These take raw bytes instead of JSON.
  const uploads = {
    '/api/picture': { type: /^image\//, most: 12_000_000, run: (bytes) => { const id = savePicture(hub.media, bytes); if (!id) throw new UserError('That picture type isn\'t supported.'); return { id }; } },
    '/api/hear': { type: /^application\/octet-stream$/, most: MOST, run: async (pcm) => {
      if (!hub.hearing) throw new UserError('Voice typing isn\'t running.');
      if (pcm.length < 6400 || loudness(pcm) < 0.002) throw new UserError('I didn\'t hear anything. Check your microphone.');
      try { return { text: await hub.hearing.hear(pcm) }; } catch (e) { throw new UserError(e.message); }
    } },
  };

  return http.createServer(async (req, res) => {
    const send = (code, body, type = 'application/json') => { res.writeHead(code, { ...HEADERS, 'content-type': type }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
    try {
      if (!own().includes(req.headers.host)) return send(403, { error: 'Open this from the computer it runs on.' });
      const { pathname } = new URL(req.url, 'http://localhost');
      if (req.method === 'GET') {
        if (pathname === '/api/events') {
          res.writeHead(200, { ...HEADERS, 'content-type': 'text/event-stream' });
          res.write(`data: ${JSON.stringify({ type: 'state', state: hub.snapshot() })}\n\n`);
          screens.add(res);
          const beat = setInterval(() => res.write(': hi\n\n'), 25_000);
          return req.on('close', () => { clearInterval(beat); screens.delete(res); });
        }
        if (pathname === '/api/map') return send(200, await listFiles(hub.project(hub.store.state.activeProjectId).path));
        const [, kind, ...rest] = pathname.split('/').map(decodeURIComponent);
        if (kind === 'sent') { const file = savedPicture(hub.media, rest[0]); return file ? sendFile(req, res, file, HEADERS) : send(404, { error: 'Not found.' }); }
        if (kind === 'made') {
          // Only files an agent's message really lists, and only inside that project
          const p = Object.hasOwn(hub.store.state.projects, rest[0]) && hub.store.state.projects[rest[0]], room = p && Object.hasOwn(p.rooms, rest[1]) && p.rooms[rest[1]];
          const name = room && room.messages.find((m) => m.id === rest[2])?.made?.[Number(rest[3])], file = name && await projectMedia(p.path, name).catch(() => null);
          return file ? sendFile(req, res, file, HEADERS) : send(404, { error: 'Not found.' });
        }
        const file = FILES[pathname];
        return file ? send(200, fs.readFileSync(path.resolve(ROOT, file[0])), file[1]) : send(404, { error: 'Not found.' });
      }
      const upload = req.method === 'POST' && Object.hasOwn(uploads, pathname) && uploads[pathname];
      const action = !upload && req.method === 'POST' && Object.hasOwn(actions, pathname) && actions[pathname];
      if (!action && !upload) return send(404, { error: 'Not found.' });
      const origin = req.headers.origin;
      if ((origin && !own().some((h) => origin === `http://${h}`)) || !(upload ? upload.type.test(req.headers['content-type'] ?? '') : req.headers['content-type']?.startsWith('application/json')))
        return send(403, { error: 'Another website tried to use this app, so it was blocked.' });
      if (upload) {
        const parts = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > upload.most) return send(413, { error: 'That is too big to send.' }); parts.push(chunk); }
        return send(200, { ok: true, ...await upload.run(Buffer.concat(parts)) });
      }
      let body = '';
      req.setEncoding('utf8'); // keeps emoji whole when a message arrives in pieces
      for await (const chunk of req) { body += chunk; if (body.length > 300_000) return send(413, { error: 'That is too much to send at once.' }); }
      await action(JSON.parse(body || '{}'));
      send(200, { ok: true });
    } catch (error) {
      if (!(error instanceof UserError)) console.error(error);
      send(error instanceof UserError ? 400 : 500, { error: error instanceof UserError ? error.message : 'Something broke in the app. The black window has the details.' });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const PORT = Number(process.env.PORT) || 4777;
  const own = process.env.OVERMIND_DATA, copies = own ? path.join(own, 'backups') : path.join(ROOT, '..', 'Overmind Backups');
  const store = new Store(own || path.join(ROOT, 'data'), { recover: () => newestChats(copies) });
  const agents = [createClaude(), createCodex()];
  const hub = new Hub(store, agents);
  hub.hearing = createHearing(path.join(path.dirname(store.file), 'models'));
  const url = `http://localhost:${PORT}`;
  const open = () => { if (process.argv.includes('--open')) execFile(process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open', [url], () => {}); };
  const server = createServer(hub, { port: () => PORT });
  server.on('error', (e) => { if (e.code === 'EADDRINUSE') { console.log(`Already running at ${url}`); open(); } else throw e; });
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Overmind is running at ${url}\nKeep this window open. Close it to stop.`); open();
    // Only the copy that got the port does any work, so opening the app twice can't mix up saved chats.
    findRepo(ROOT).then((repo) => { const duet = new Duet(hub, { repo: tasksRepo(repo) }); hub.changed(); return duet.start(); });
    // data/backups.json can add folders that aren't projects here: { "folders": ["..."], "to": "..." }
    hub.keeper = new Keeper({ store, to: copies, onChange: () => hub.emit('change') }).start();
    const settings = path.join(path.dirname(store.file), 'backups.json'); let extra = {};
    try { if (fs.existsSync(settings)) extra = JSON.parse(fs.readFileSync(settings, 'utf8')); } catch { console.error('data/backups.json could not be read, so only project folders are backed up.'); }
    hub.backup = new Backup({ folders: () => [...extra.folders ?? [], ...Object.values(store.state.projects).map((p) => p.path).filter((p) => fs.existsSync(p))], autosaves: process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Roblox/RobloxStudio/AutoSaves'), to: extra.to ?? path.join(ROOT, '..', 'Game Backups', 'Automatic'), onChange: () => hub.changed() }).start();
    Promise.all(agents.map((a) => a.refresh())).then(() => hub.changed());
  });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { for (const id of hub.running.keys()) hub.stop(id); store.flush(); process.exit(0); });
}
