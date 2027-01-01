// Shows Markdown as page parts. Text stays text, and only https links can be clicked.
const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>)]+[^\s<>).,;:!?])|(?<![\w*])\*([^*\s][^*]*)\*(?!\w)/g;
function inline(h, s) {
  const out = []; let at = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m.index > at) out.push(s.slice(at, m.index)); at = m.index + m[0].length; const url = m[4] ?? m[5];
    out.push(m[1] ? h('b', {}, m[1]) : m[2] ? h('code', {}, m[2]) : url ? h('a', { href: url, target: '_blank', rel: 'noreferrer' }, m[3] ?? url) : h('i', {}, m[6]));
  }
  out.push(s.slice(at)); return out;
}
const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
const table = (h, rows, t) => h('div.tab', {}, h('table', {}, h('tr', {}, rows[0].map(c => h('th', {}, t(c)))), rows.slice(1).map(r => h('tr', {}, r.map(c => h('td', {}, t(c)))))));
export function paper(h, text) {
  const l = text.replace(/\r/g, '').split('\n'), out = [], t = s => inline(h, s); let i = 0;
  while (i < l.length) {
    const s = l[i]; let m;
    if (!s.trim()) i++;
    else if (/^\s*```/.test(s)) { const from = ++i; while (i < l.length && !/^\s*```/.test(l[i])) i++; out.push(h('pre', {}, l.slice(from, i++).join('\n'))); }
    else if ((m = /^(#{1,6})\s+(.*)/.exec(s))) { out.push(h('h' + Math.min(4, m[1].length), {}, t(m[2]))); i++; }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(s)) { out.push(h('hr')); i++; }
    else if (s.includes('|') && /^[\s|:-]*-[\s|:-]*$/.test(l[i + 1] ?? '') && l[i + 1].includes('|')) { const r = [cells(s)]; i += 2; while (i < l.length && l[i].includes('|')) r.push(cells(l[i++])); out.push(table(h, r, t)); }
    else if ((m = /^\s*(?:([-*+•])|\d+[.)])\s+/.exec(s))) { const k = m[1] ? 'ul' : 'ol', li = []; while (i < l.length && (m = /^(\s*)(?:[-*+•]|\d+[.)])\s+(.*)/.exec(l[i]))) { const box = /^\[([ x])\]\s+/i.exec(m[2]); li.push(h(box ? 'li.box' : 'li', { style: { 'margin-left': Math.min(4, m[1].length / 2) + 'em' } }, box ? (box[1] === ' ' ? '☐ ' : '☑ ') : '', t(box ? m[2].slice(box[0].length) : m[2]))); i++; } out.push(h(k, {}, li)); }
    else if (/^\s*>/.test(s)) { const q = []; while (i < l.length && /^\s*>/.test(l[i])) q.push(l[i++].replace(/^\s*>\s?/, '')); out.push(h('blockquote', {}, t(q.join(' ')))); }
    else { const p = [s]; i++; while (i < l.length && l[i].trim() && !/^\s*(#{1,6}\s|```|>|[-*+•]\s|\d+[.)]\s)/.test(l[i]) && !l[i].includes('|')) p.push(l[i++]); out.push(h('p', {}, p.flatMap((x, n) => n ? [h('br'), ...t(x)] : t(x)))); }
  }
  return out;
}
/** A table file, also with semicolons and with quotes. */
export function sheet(h, text) {
  const line = text.split('\n')[0], sep = [';', '\t', ','].sort((a, b) => line.split(b).length - line.split(a).length)[0], rows = [[]]; let c = '', q = false;
  for (let i = 0; i < text.length; i++) { const x = text[i]; if (q) { if (x === '"') { if (text[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { rows.at(-1).push(c); c = ''; } else if (x === '\n') { rows.at(-1).push(c); c = ''; rows.push([]); } else if (x !== '\r') c += x; }
  if (c || rows.at(-1).length) rows.at(-1).push(c); return [table(h, rows.filter(r => r.length).slice(0, 2000), x => x)];
}
