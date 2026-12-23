// The shared project board: what every agent reads first and updates after.
import { newId } from './store.mjs';

export const STATUSES = ['next', 'doing', 'done'];
const clean = (s, max = 400) => String(s ?? '').trim().slice(0, max);

export function applyBoardChange(board, change, by) {
  if (change.goal !== undefined) board.goal = clean(change.goal);
  for (const item of change.add ?? []) {
    const text = clean(item.text);
    if (text) board.items.push({ id: newId(), text, status: STATUSES.includes(item.status) ? item.status : 'next', by, at: Date.now() });
  }
  for (const edit of change.set ?? []) {
    const item = board.items.find((i) => i.id === edit.id);
    if (!item) continue;
    if (STATUSES.includes(edit.status)) item.status = edit.status;
    if (clean(edit.text)) item.text = clean(edit.text);
    Object.assign(item, { by, at: Date.now() });
  }
  if (change.remove) {
    board.items = board.items.filter((i) => !change.remove.includes(i.id));
    board.decisions = board.decisions.filter((d) => !change.remove.includes(d.id));
  }
  for (const text of change.decisions ?? [])
    if (clean(text)) board.decisions.push({ id: newId(), text: clean(text), by, at: Date.now() });
  return board;
}

export function boardAsText(project, nameOf) {
  const { board, work } = project;
  const lines = [`Project: ${project.name}`, `Goal: ${board.goal || '(not set)'}`];
  const labels = { doing: 'Doing now', next: 'Up next', done: 'Done' };
  for (const status of ['doing', 'next', 'done']) {
    const items = board.items.filter((i) => i.status === status).slice(status === 'done' ? -15 : 0);
    lines.push('', `${labels[status]}:`, ...(items.length ? items.map((i) => `- [${i.id}] ${i.text}`) : ['- nothing']));
  }
  lines.push('', 'Decisions the user made or approved:',
    ...(board.decisions.length ? board.decisions.slice(-20).map((d) => `- ${d.text}`) : ['- none yet']));
  lines.push('', 'Latest work by every agent (recorded automatically):',
    ...(work.length ? work.slice(-8).map((w) =>
      `- ${nameOf(w.agent)}: asked "${w.ask}"${w.files.length ? `; changed ${w.files.join(', ')}` : ''}${w.outcome ? `; said "${w.outcome}"` : ''}`) : ['- none yet']));
  return lines.join('\n');
}
