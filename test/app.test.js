// The whole server with a stand-in for Claude Code. No network, no models.
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import http from 'node:http'; import WebSocket from 'ws';
process.env.AI_TEAM_CALL_HOME = mkdtempSync(join(tmpdir(), 'atc-app-')); process.env.AI_TEAM_CALL_CLAUDE = fileURLToPath(new URL('./fake-claude.mjs', import.meta.url));
const { start } = await import('../src/server.js');
const app = await start({ port: 0 }), host = `localhost:${app.port}`, base = `http://${host}`;
after(() => app.stop());
const api = async (f, b = {}, h = {}) => { const r = await fetch(`${base}/api/${f}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...h }, body: JSON.stringify(b) }); return { code: r.status, ...(await r.json()) }; };
const seen = [], ws = new WebSocket(`ws://${host}/live`, { origin: base }); ws.on('message', d => { const m = JSON.parse(d); seen.push(m); if (m.type === 'end') setTimeout(() => ws.send('{"type":"played"}'), 5); });
const until = async (f, what = '') => { for (let i = 0; i < 300; i++) { const x = f(); if (x) return x; await new Promise(r => setTimeout(r, 20)); } assert.fail('waited for ' + (what || f)); };
const job = re => app.store.jobs.findLast(j => re.test(j.text)), said = () => seen.filter(m => m.type === 'say').map(m => m.text).join(' ');
await until(() => seen.length);

test('the first team is saved at once, so tasks still find their teammate after a restart', () => {
  assert.deepEqual(JSON.parse(readFileSync(join(process.env.AI_TEAM_CALL_HOME, 'team.json'), 'utf8')).map(m => m.id), app.store.team.map(m => m.id));
});
test('only its own page gets in', async () => {
  assert.equal((await api('check', {}, { origin: 'https://evil.example' })).code, 403); assert.equal((await api('check', {}, { 'content-type': 'text/plain' })).code, 403); assert.equal((await api('constructor')).code, 404);
  const bad = new WebSocket(`ws://${host}/live`, { origin: 'https://evil.example' }); assert(await new Promise(r => { bad.on('error', () => r(true)); bad.on('open', () => r(false)); }));
  assert.equal(await new Promise(r => http.get({ port: app.port, host: '127.0.0.1', headers: { host: 'evil.example' } }, x => r(x.statusCode))), 403);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/src/server.js', '/%00']) assert.notEqual((await fetch(base + p)).status, 200);
  for (const p of ['//', '/%', '/%E0%A4%A']) assert.notEqual((await fetch(base + p)).status, 200, p); // a broken address must not stop the app
  assert.equal((await fetch(base + '/')).status, 200);
});
test('a call: greeting, an answer, a task with a question on the screen', async () => {
  ws.send('{"type":"join"}'); await until(() => /What do we start with/.test(said()));
  ws.send(JSON.stringify({ type: 'text', text: 'Otto, how are you?' })); await until(() => /Otto here. I heard you/.test(said()));
  ws.send(JSON.stringify({ type: 'text', text: 'Mia, draft something' })); await until(() => job(/^draft a reply/)?.state === 'ok'); assert.equal(job(/^draft/).checked, 'ok');
  await until(() => /That task is finished/.test(said())); await new Promise(r => setTimeout(r, 100)); assert(!job(/must never run/)); assert(!/DO:/.test(said()));
});
test('speaking over a teammate stops the answer', async () => {
  ws.send(JSON.stringify({ type: 'text', text: 'Mia, a long story please' })); await until(() => /sentence number 3/.test(said())); ws.send(JSON.stringify({ type: 'text', text: 'Mia, stop that' }));
  const n = seen.length; await until(() => seen.slice(n).some(m => m.type === 'say' && /Mia here/.test(m.text))); assert(!/sentence number 40/.test(said()));
});
test('handing over and planning by voice', async () => {
  ws.send(JSON.stringify({ type: 'text', text: 'Mia, hand over please' })); await until(() => seen.findLast(m => m.type === 'say')?.text === 'Otto here. I heard you.' || /knows that better/.test(said()) && seen.at(-1)?.type === 'end' && seen.at(-1).mate === app.store.team[1].id);
  ws.send(JSON.stringify({ type: 'text', text: 'June, plan for every weekday' })); await until(() => app.store.team[2].routines.some(r => r.text === 'send me the plan' && r.on && r.next));
});
test('nothing is sent without a click, and a click counts once', async () => {
  const mia = app.store.team[0]; await api('task', { mateId: mia.id, text: 'send the mail' }); await until(() => job(/^send the/)?.state === 'fail'); assert.match(job(/^send the/).result, /did not want/);      // Gmail is not allowed yet
  await api('save', { mate: { ...mia, can: { ...mia.can, apps: ['claude.ai Gmail'] } } });
  for (const yes of [false, true]) {
    await api('task', { mateId: mia.id, text: `send it ${yes}` }); const j = await until(() => job(new RegExp(`send it ${yes}`))?.state === 'ask' && job(new RegExp(`send it ${yes}`)));
    const ask = j.asks[0]; assert.equal(ask.fields[0][1], 'dana@example.com'); assert.equal((await api('decide', { job: j.id, ask: 'wrong', yes: true })).code, 400);
    assert.equal((await api('decide', { job: j.id, ask: ask.id, yes })).code, 200); assert.equal((await api('decide', { job: j.id, ask: ask.id, yes: true })).code, 400); await until(() => j.state === (yes ? 'ok' : 'fail'));
  }
});
test('looking something up during the call: no waiting task, and ideas from read text need a click', async () => {
  const n = seen.length; ws.send(JSON.stringify({ type: 'text', text: 'Mia, any new mail?' })); await until(() => seen.slice(n).some(m => m.type === 'say' && /Two new mails/.test(m.text))); assert(seen.slice(n).some(m => m.type === 'doing' && /Gmail/.test(m.text)));
  const j = await until(() => job(/^answer them all/)); assert.equal(j.state, 'missed'); assert(j.offered); assert(!/likes attackers/.test(app.store.team[0].notes)); await api('drop', { job: j.id });
});
const hear = async (text, gap = 20) => { app.speech.emit('speaking', true); await new Promise(r => setTimeout(r, gap)); app.speech.emit('speaking', false); app.speech.emit('text', { text }); };
const heardSince = n => seen.slice(n).filter(m => m.type === 'heard').map(m => m.text);
test('a pause in the middle of a sentence does not cut the person off', async () => {
  await until(() => !app.call.turn && !app.call.playing); app.call.quiet = 0; let n = seen.length; await hear('Otto, can you tell me about the'); await new Promise(r => setTimeout(r, 400)); assert.deepEqual(heardSince(n), []); await hear('two late invoices.'); await until(() => heardSince(n).length); assert.deepEqual(heardSince(n), ['Otto, can you tell me about the two late invoices.']);
});
test('speaking over a teammate pauses at once, its own echo does not stop it', async () => {
  await until(() => !app.call.turn && !app.call.playing); let n = seen.length; ws.send(JSON.stringify({ type: 'text', text: 'Mia, a long story please' })); await until(() => seen.slice(n).some(m => m.type === 'say' && /number 4/.test(m.text))); const at = seen.length;
  await hear('This is sentence number 2 of the story.', 600); await until(() => seen.slice(at).some(m => m.type === 'hold' && !m.on)); assert(seen.slice(at).some(m => m.type === 'hold' && m.on)); assert.deepEqual(heardSince(at), []); assert(app.call.playing);
  await hear('Of the story. Mia, please stop now.', 30); await until(() => heardSince(at).length); assert.match(heardSince(at)[0], /Mia, please stop now/); assert(seen.slice(at).some(m => m.type === 'hush'));
});
test('everyone answers, one after the other, and thinks at the same time', async () => {
  await until(() => !app.call.turn && !app.call.playing); const n = seen.length, t = Date.now(); ws.send(JSON.stringify({ type: 'text', text: 'Good morning everyone' })); await until(() => seen.slice(n).filter(m => m.type === 'end').length === app.store.team.length); assert.deepEqual(seen.slice(n).filter(m => m.type === 'end').map(m => m.mate).sort(), app.store.team.map(m => m.id).sort()); assert(Date.now() - t < 3000);
});
test('a question is answered and the task goes on', async () => {
  await api('task', { mateId: app.store.team[1].id, text: 'a question first' }); const j = await until(() => job(/question first/)?.state === 'question' && job(/question first/)); await api('reply', { job: j.id, text: 'Fernhill' }); await until(() => j.state === 'ok'); assert.match(j.result, /Fernhill/);
});
test('who is ready first speaks first, and an interruption ends the round', async () => {
  await until(() => !app.call.turn && !app.call.playing); let n = seen.length; ws.send(JSON.stringify({ type: 'text', text: 'Everyone, a slow start for Mia' })); await until(() => seen.slice(n).filter(m => m.type === 'end').length === app.store.team.length); assert.equal(seen.slice(n).filter(m => m.type === 'end').at(-1).mate, app.store.team[0].id);
  n = seen.length; ws.send(JSON.stringify({ type: 'text', text: 'Everyone, a slow start for Mia' })); await until(() => seen.slice(n).some(m => m.type === 'say')); ws.send(JSON.stringify({ type: 'text', text: 'Otto, only you' })); await until(() => /only you/.test(app.call.log.findLast(l => l.who === 'me').text)); await new Promise(r => setTimeout(r, 900)); assert(!seen.slice(n).some(m => m.type === 'say' && /^Mia/.test(m.text))); assert(!app.call.queue.length);
});
test('keeping an eye on something: silent when there is nothing new', async () => {
  const m = app.store.team[1]; await api('task', { mateId: m.id, text: 'keep an eye on Dana', when: { kind: 'hours', every: 60, time: '09:00', until: '17:00' } }); const r = () => app.store.mate(m.id).routines.find(x => /keep an eye/.test(x.text)); assert(r().next > Date.now());
  await api('routine', { mateId: m.id, id: r().id, now: true }); const j = await until(() => job(/keep an eye/)?.state === 'ok' && job(/keep an eye/)); assert.equal(r().last, 'Dana wrote.');
  await api('routine', { mateId: m.id, id: r().id, now: true }); await until(() => app.store.jobs.filter(x => /keep an eye/.test(x.text)).length === 1 && app.work.live.size === 0); assert.equal(job(/keep an eye/).id, j.id); assert(!('last' in (await api('export', { id: m.id })).routines.at(-1)));
});
test('keeping an eye on something: a change is never hidden, a note on the own desk is', async () => {
  const mia = app.store.team[0]; app.work.add(mia, 'watch and write a document', { watch: true }); const j = await until(() => job(/^watch and write a doc/)?.state === 'ok' && job(/^watch and write a doc/));
  assert.match(j.result, /A document was changed/); assert.deepEqual(j.docs, ['Seen.md']); await api('docdrop', { name: 'Seen.md' });
  app.work.add(mia, 'watch and write on the desk', { watch: true }); await until(() => !job(/^watch and write on/));
});
test('reading shared documents is noticed, however the path is written', async () => {
  const { looksAtShared } = await import('../src/docs.js'), home = join(process.env.AI_TEAM_CALL_HOME, 'desk', 'x'), dir = join(process.env.AI_TEAM_CALL_HOME, 'shared');
  for (const p of [dir, dir + '/a.md', home + '/../../shared/a.md', '../../shared/a.md']) assert(looksAtShared('Read', { file_path: p }, home), p);
  assert(looksAtShared('Glob', { pattern: '../../shared/*' }, home)); for (const p of [home + '/a.md', 'a.md', dir + '-old/a.md']) assert(!looksAtShared('Read', { file_path: p }, home), p);
});
test('shared documents', async () => {
  await api('task', { mateId: app.store.team[0].id, text: 'make a price list' }); const j = await until(() => job(/price list/)?.state === 'ok' && job(/price list/)); assert.deepEqual(j.docs, ['Price list.md']); await until(() => seen.some(m => m.type === 'docs' && m.docs[0]?.name === 'Price list.md'));
  const d = await api('doc', { name: 'Price list.md' }); assert.equal(d.text, '# Prices'); const s = await api('docsave', { name: d.name, text: '# New', at: d.at }); assert.equal(s.code, 200); assert.equal((await api('docsave', { name: d.name, text: 'x', at: d.at + 5 })).code, 400); assert.equal((await api('docsave', { name: d.name, text: 'x' })).code, 400);
  const { symlinkSync } = await import('node:fs'); symlinkSync('/etc/hosts', join(process.env.AI_TEAM_CALL_HOME, 'shared', 'link.txt')); for (const name of ['../team.json', '/etc/hosts', '.hidden', 'link.txt', 'a\\b', null, 'gone.md']) assert.equal((await api('doc', { name })).code, 400, String(name));
  assert.equal((await api('docsave', { name: 'Plan', text: 'Hi' })).name, 'Plan.md'); await api('docdrop', { name: 'Plan.md' }); assert.equal((await api('doc', { name: 'Plan.md' })).code, 400);
});
test('at most four tasks at once, and they can be stopped', async () => {
  for (let i = 0; i < 6; i++) await api('task', { mateId: app.store.team[0].id, text: `slow ${i}` }); const s = app.store.jobs.filter(j => /^slow/.test(j.text)); assert.equal(s.filter(j => j.state === 'work').length, 4); for (const j of [...s].reverse()) await api('stop', { job: j.id }); assert(s.every(j => j.state === 'fail'));
});
test('team settings', async () => {
  const z = await api('invent', { wish: 'someone who plans my trips' }); assert.equal(z.name, 'Zoe'); assert.deepEqual([z.can.web, z.can.files, z.can.apps], [true, false, []]);
  const s = await api('save', { mate: z }); assert.equal(app.store.team.length, 5); const file = await api('export', { id: s.id }); const i = await api('import', { file }); assert.equal(i.name, 'Zoe'); assert.equal(i.routines[0].on, false); await api('remove', { id: i.id }); assert.equal(app.store.team.length, 5);
  assert.equal((await api('save', { mate: { ...s, can: { folders: ['/'] } } })).code, 400); assert.deepEqual(await api('apps').then(a => [a[0], a[2]]), [{ name: 'claude.ai Gmail', ok: true }, { name: 'old', ok: false }]);
  await api('settings', { me: 'Sam', voiceModel: 'x' }); const f = JSON.parse(readFileSync(join(process.env.AI_TEAM_CALL_HOME, 'settings.json'))); assert.equal(f.me, 'Sam'); assert.equal(f.voiceModel, 'sonnet');
});
test('notes after a call', async () => {
  ws.send('{"type":"leave"}'); await until(() => seen.some(m => m.type === 'docs' && m.docs.some(d => /^Call \d{4}/.test(d.name)))); const name = seen.findLast(m => m.type === 'docs').docs.find(d => /^Call/.test(d.name)).name; assert.match((await api('doc', { name })).text, /## To do\n- Mia/);
});
test('tasks from the time the app was closed are offered, not started', async () => {
  const { Clock } = await import('../src/schedule.js'), now = Date.now(), r = (id, next) => ({ id, text: id, on: true, next, when: { kind: 'daily', time: '09:00' } }), run = [], missed = [];
  const c = new Clock({ team: [{ routines: [r('old', now - 3600e3), r('now', now - 1000), r('later', now + 1e6)] }], saveTeam() {} }, { run: (m, r) => run.push(r.id), missed: (m, r) => missed.push(r.id) }); c.tick(true); assert.deepEqual([run, missed], [['now'], ['old']]);
});
