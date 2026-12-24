// Splits a reply into plain words, code, bold, italics and links. A report quotes pages from the web,
// so only ordinary http and https addresses ever become links. Everything else stays plain text.
const PIECES = /`(?<code>[^`]+)`|\*\*(?<bold>[^*]+)\*\*|(?<![\w*])\*(?<italic>[^*\s](?:[^*\n]*[^*\s])?)\*(?![\w*])|\[(?<words>(?:[^[\]\n]|\[[^[\]\n]*\])+)\]\((?<to>https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)|(?<bare>https?:\/\/(?:[^\s<>"`*()]|\([^\s()]*\))*(?:[^\s<>"`*()\]}'.,;:!?]|\([^\s()]*\)))/gi;

const siteOf = (address) => { try { return new URL(address).hostname.replace(/^www\./, ''); } catch { return ''; } };
const shorten = (address) => address.replace(/^https?:\/\/(www\.)?/i, '').replace(/^(.{44}).+$/, '$1…');

export function pieces(text) {
  const out = [];
  let end = 0;
  for (const m of text.matchAll(PIECES)) {
    const { code, bold, italic, words, to, bare } = m.groups, href = to ?? bare, site = href && siteOf(href);
    if (href && !site) continue;
    if (m.index > end) out.push({ text: text.slice(end, m.index) });
    end = m.index + m[0].length;
    const number = words?.match(/^\[?(\d+)\]?$/)?.[1]; // a source number, like [1]
    if (code) out.push({ code });
    else if (bold) out.push({ bold });
    else if (italic) out.push({ italic });
    else out.push({ href, site, cite: !!number, text: number ? `[${number}]` : words?.replace(/[*`]/g, '') ?? shorten(href) });
  }
  if (end < text.length) out.push({ text: text.slice(end) });
  return out;
}

/** The same reply for reading out loud: no source numbers, and no spelled-out addresses. */
export const spoken = (text) => pieces(text).map((p) => (p.cite ? '' : p.href ? (p.text.startsWith(p.site) ? 'a link' : p.text) : p.bold || p.italic ? spoken(p.bold ?? p.italic) : p.code ?? p.text)).join('').replace(/ {2,}/g, ' ').replace(/ ([.,;:])/g, '$1');
