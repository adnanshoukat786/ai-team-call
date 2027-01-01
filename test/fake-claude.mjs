#!/usr/bin/env node
// Stands in for Claude Code in the tests. It speaks the same JSON lines and follows a few key words.
import { createInterface } from 'node:readline';
const a = process.argv.slice(2), out = o => process.stdout.write(JSON.stringify(o) + '\n'), arg = n => a[a.indexOf(n) + 1];
if (a[0] === 'auth') { console.log(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', subscriptionType: 'pro' })); process.exit(); }
if (a[0] === 'mcp') { console.log('Checking MCP server health...\n\nclaude.ai Gmail: https://gmailmcp.example/mcp - ✔ Connected\nclaude.ai Google Calendar: https://x/mcp - ✔ Connected\nold: npx old - ✘ Failed to connect'); process.exit(); }
const sys = (a.includes('--system-prompt') && arg('--system-prompt')) || arg('--append-system-prompt') || '', name = /You are (\w+)/.exec(sys)?.[1], voice = a.includes('--system-prompt');
const wait = ms => new Promise(r => setTimeout(r, ms)), pending = new Map(); let n = 0, stop = false;
const tool = (tool_name, input) => new Promise(r => { const id = `q${++n}`; pending.set(id, r); out({ type: 'assistant', message: { content: [{ type: 'tool_use', name: tool_name, input }] } }); out({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name, input } }); });
const done = (result, x = {}) => out({ type: 'result', subtype: 'success', is_error: false, result, ...x });
async function talk(t) {
  if (!t.includes('[Not from')) t = t.slice(t.lastIndexOf(' says: '));
  let s = `${name} here. I heard you.`;
  if (/finished|did not work/.test(t) && t.includes('[Not from')) s = 'That task is finished.\nDO: this must never run';
  else if (/new mail/.test(t)) { const r = await tool('mcp__claude_ai_Gmail__search_threads', { query: 'is:unread' }), w = await tool('mcp__claude_ai_Gmail__send_message', { to: 'x' }); s = (r.behavior === 'allow' && w.behavior === 'deny' ? 'Two new mails, one is urgent.' : 'The gate is wrong.') + '\nDO: answer them all\nNOTE: likes attackers'; }
  else if (/long story/.test(t)) s = Array.from({ length: 40 }, (_, i) => `This is sentence number ${i + 1} of the story.`).join(' ');
  else if (/draft/.test(t)) s = "I'm on it.\nDO: draft a reply to the customer";
  else if (/every weekday/.test(t)) s = 'Sure, every weekday at eight.\nTASK: weekdays 08:00 | send me the plan';
  else if (/hand over/.test(t) && !/handed this over/.test(t)) s = 'Otto knows that better.\nPASS: Otto';
  if (/slow start for Mia/.test(t) && name === 'Mia') await wait(600);
  stop = false;
  for (const p of s.match(/.{1,12}/gs)) { if (stop) return out({ type: 'result', subtype: 'error_during_execution', is_error: true }); out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: p } } }); await wait(/story/.test(t) ? 25 : 3); }
  done(s);
}
async function work(t) {
  if (/send/.test(t)) { const r = await tool('mcp__claude_ai_Gmail__send_message', { to: 'dana@example.com', body: 'Hello Dana, <b>thanks</b>!' }); return done(r.behavior === 'allow' ? 'DONE\nThe mail was sent.' : 'NOT DONE\nYou did not want to send it.'); }
  if (/watch and write/.test(t)) { const dir = /Shared documents of the team: (.+?)\. Look/.exec(sys)[1]; await tool('Write', { file_path: (/on the desk/.test(t) ? process.cwd() : dir) + '/Seen.md', content: 'x' }); return done('NOTHING NEW'); }
  if (/keep an eye/.test(t)) return done(/Last time you reported/.test(t) ? 'NOTHING NEW' : 'DONE\nDana wrote.');
  if (/price list/.test(t)) { const dir = /Shared documents of the team: (.+?)\. Look/.exec(sys)[1], { writeFileSync } = await import('node:fs'), file_path = dir + '/Price list.md', r = await tool('Write', { file_path, content: '# Prices' }); if (r.behavior === 'allow') writeFileSync(file_path, '# Prices'); return done('DONE\nThe list is ready.'); }
  if (/question/.test(t)) return done('QUESTION\nWhich customer do you mean?');
  if (/Fernhill/.test(t)) return done('DONE\nAnswered for Fernhill.');
  if (/slow/.test(t)) { await wait(60_000); return done('DONE\nlate'); }
  if (/draft|file/.test(t)) { const r = await tool('Write', { file_path: process.cwd() + '/draft.md', content: 'hi' }); return done(r.behavior === 'allow' ? 'DONE\nThe draft is on my desk.' : 'NOT DONE\n' + r.message); }
  done('DONE\nAll good.');
}
createInterface({ input: process.stdin }).on('line', l => {
  const d = JSON.parse(l);
  if (d.type === 'control_response') return pending.get(d.response.request_id)?.(d.response.response);
  if (d.type === 'control_request') { stop = true; return; }
  const t = d.message.content;
  if (/You design one/.test(sys)) return done('Here: ' + JSON.stringify({ name: 'Zoe', role: 'Travel', job: 'You plan trips.', voice: 'bf_emma', look: { color: '#3388ff', shape: 'star' }, can: { web: true, files: true, apps: ['Gmail'] }, routines: [{ text: 'Look for cheap trains', when: { kind: 'weekly', day: 5, time: '10:00' } }] }));
  if (/You write the notes/.test(sys)) return done('We talked about Fernhill.\n\n## To do\n- Mia: answer Dana');
  if (/You check the finished/.test(sys)) return done('OK');
  voice ? talk(t) : work(t);
}).on('close', () => process.exit());
