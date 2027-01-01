// The parts of the page that can be tested without a browser.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { lips } from '../src/lips.js'; import { mouth } from '../web/audio.js'; import { LINES } from '../web/demo-script.js'; import { TEMPLATES } from '../web/templates.js'; import { VOICES } from '../src/speech.js'; import { SHAPES, TOPS, EYES, cleanMate } from '../src/store.js';

test('the mouth closes for m, b and p and after the last sound', () => {
  const l = lips([['m', .1], ['ɑ', .2], ['p', .1]]); assert.equal(mouth(l, .05)[0], 0); assert(mouth(l, .2)[0] > .9); assert.equal(mouth(l, .35)[0], 0); assert.deepEqual(mouth(l, 9), [0, 0]); assert.deepEqual(mouth([[0, 0, 0]], 1), [0, 0]);
  for (let i = 1; i < l.length; i++) assert(l[i][0] >= l[i - 1][0]);
});
test('every demo sentence and voice is recorded, with mouth movements', () => {
  const clips = JSON.parse(readFileSync(new URL('../web/demo/clips.json', import.meta.url)));
  for (const k of [...Object.keys(LINES), ...Object.keys(VOICES).map(v => 'sample_' + v)]) { assert(existsSync(new URL(`../web/demo/${k}.mp3`, import.meta.url)), k); assert(clips[k].length > 8, k); }
});
test('the ready-made teammates are valid, and nothing of them runs by itself', () => {
  for (const t of TEMPLATES) { const m = cleanMate(t); for (const k of ['name', 'role', 'job', 'voice', 'look']) assert.deepEqual(m[k], t[k]); assert(m.routines.every(r => !r.on && r.next === null)); assert(!m.can.terminal || m.ask); }
});
test('the page has the same shapes as the app', () => { const s = readFileSync(new URL('../web/character.js', import.meta.url), 'utf8'); for (const [n, l] of Object.entries({ SHAPES, TOPS, EYES })) assert(s.includes(`${n} = [${l.map(x => `'${x}'`).join(', ')}]`), n); });
test('the page never turns text into HTML', () => { for (const f of readdirSync(new URL('../web/', import.meta.url)).filter(f => f.endsWith('.js'))) assert(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/.test(readFileSync(new URL('../web/' + f, import.meta.url), 'utf8')), f); });
test('documents: Markdown and tables become page parts, and strange links do not work', async () => {
  const { paper, sheet } = await import('../web/paper.js'), h = (t, p, ...k) => `<${t}${p?.href ? ' ' + p.href : ''}>${k.flat(9).join('')}</>`, md = t => paper(h, t).join('');
  assert.equal(md('# Hi\n\nA **b** [c](https://x.example)'), '<h1>Hi</><p>A <b>b</> <a https://x.example>c</></>'); assert(!md('[x](javascript:alert(1))').includes('<a')); assert.match(md('- a\n- [x] b'), /<li>a<\/><li.box>☑ b/); assert.match(md('|a|b|\n|--|--|\n|1|2|'), /<th>a<\/>.*<td>2/); assert.match(sheet(h, 'a;b\n"x;1";2')[0], /<td>x;1</); for (const t of ['|', '>', '```', '#', '- ', '1. a\nb | c', 'a\n| b']) md(t);
});
