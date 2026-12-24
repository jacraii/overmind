// Opens a sign-in page in the normal browser. Only the makers' own sites are allowed.
import { execFile } from 'node:child_process';

const SITES = ['claude.ai', 'claude.com', 'anthropic.com', 'openai.com', 'chatgpt.com'];
export function signInPage(text) {
  for (const [found] of String(text).matchAll(/https:\/\/[^\s"'<>]+/g)) {
    try { const url = new URL(found); if (!url.port && !url.username && SITES.some((s) => url.hostname === s || url.hostname.endsWith(`.${s}`))) return url.href; } catch { /* not a full address yet */ }
  }
  return null;
}
export function openPage(url) {
  if (!signInPage(url)) return;
  const [program, ...args] = process.platform === 'win32' ? ['rundll32.exe', 'url.dll,FileProtocolHandler'] : [process.platform === 'darwin' ? 'open' : 'xdg-open'];
  execFile(program, [...args, url], () => {});
}
