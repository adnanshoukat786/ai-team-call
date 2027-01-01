// The demo in the browser: the same screens, an invented company, and recorded voices. No Claude, no server.
import { TEMPLATES } from './templates.js';
import { LINES, SAMPLE } from './demo-script.js';

const VOICES = { af_heart: 'Warm, US', af_bella: 'Lively, US', af_nicole: 'Soft, US', af_sarah: 'Clear, US', am_fenrir: 'Deep, US', am_michael: 'Calm, US', am_puck: 'Upbeat, US', bf_emma: 'Friendly, UK', bf_isabella: 'Elegant, UK', bm_george: 'Classic, UK', bm_fable: 'Storyteller, UK' };
const KEY = 'ai-team-call-demo', id = () => Math.random().toString(36).slice(2, 10), wait = ms => new Promise(r => setTimeout(r, ms)), copy = x => JSON.parse(JSON.stringify(x));
const SUGGEST = ['Good morning, everyone', 'Who is waiting for a reply?', 'Which invoices are late?', 'Check my website every morning', 'How does this work?'];
function next(w) {
  if (w.kind === 'hours') { const d = new Date(), t = s => { const [h, m] = s.split(':'); return h * 60 + +m; }; for (let i = 0; i < 9; i++, d.setDate(d.getDate() + 1)) if (w.weekend || d.getDay() % 6) for (let x = t(w.time); x <= t(w.until); x += w.every) { const y = +new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, x); if (y > Date.now()) return y; } return null; }
  const [h, m] = w.time.split(':').map(Number), d = w.kind === 'once' ? new Date(w.date + 'T00:00') : new Date(); d.setHours(h, m, 0, 0); if (w.kind === 'once') return d > Date.now() ? +d : null;
  for (let i = 0; i < 9; i++, d.setDate(d.getDate() + 1)) if (d > Date.now() && (w.kind === 'daily' || (w.kind === 'weekdays' && d.getDay() % 6) || (w.kind === 'weekly' && d.getDay() === w.day))) return +d;
  return null;
}
const routine = r => ({ id: r.id ?? id(), text: r.text, when: r.when, on: r.on !== false, next: r.on !== false ? next(r.when) : null });
const full = m => ({ id: m.id ?? id(), name: m.name || 'Sam', role: m.role || 'Helper', job: m.job ?? '', voice: m.voice in VOICES ? m.voice : 'af_heart', look: { ...m.look }, can: { web: false, files: false, terminal: false, browser: false, apps: [], folders: [], ...m.can }, ask: m.ask ?? 'normal', notes: m.notes ?? '', routines: (m.routines ?? []).map(routine) });
function starter() {
  const t = TEMPLATES.slice(0, 4).map(x => full(copy(x))); t[0].can.apps = ['claude.ai Gmail']; t[1].can.apps = ['QuickBooks']; for (const m of t.slice(0, 2)) m.routines = m.routines.map(r => routine({ ...r, on: true })); return t;
}

const DOCS = [
  ['How we write to customers.md', 'Every teammate reads this before writing to a customer.\n\n- Start with **Hi** and the first name\n- Answer the question in the first sentence\n- Three short paragraphs at most\n- Never promise a date that is not in the order list\n\n## Our delivery times\n\n| Product | Time |\n| --- | --- |\n| Coffee, 1 kg | 2 days |\n| Gift box | 4 days |\n| Machines | 2 weeks |\n'],
  ['Late invoices.md', 'As of this morning. **730 € are open.**\n\n| Customer | Amount | Days late |\n| --- | --- | --- |\n| Nordlicht Studio | 480 € | 12 |\n| Fernhill Café | 250 € | 3 |\n\n## To do\n\n- [ ] Remind Nordlicht Studio first\n- [x] Send Fernhill Café a copy of the invoice\n'],
];
export async function demo(tell) {
  let team; try { team = JSON.parse(localStorage.getItem(KEY)).map(full); } catch { /* first visit */ } if (!team?.length) team = starter();
  const clips = await fetch('demo/clips.json').then(r => r.json()).catch(() => ({})), files = new Map(), now = Date.now();
  let jobs = [{ id: id(), n: 1, mateId: team[0].id, text: 'Sort the new customer messages', state: 'ok', asks: [], result: 'Five new messages. Two need an answer, three are newsletters.', at: now - 42e5, ended: now - 40e5, checked: 'ok' }], calls = 0, docs = DOCS.map(([name, text], i) => ({ name, text, at: now - (i + 1) * 47e5 })), turn = 0, run = 0, over = null, reply = null, on = false;
  const settings = { me: '', about: '', hearing: 'parakeet', check: true, recap: true, bargeIn: true, voiceModel: 'sonnet', workModel: 'opus', onboarded: true };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(team)); } catch { /* private window */ } tell({ type: 'team', team: copy(team) }); };
  const job = j => { const i = jobs.findIndex(x => x.id === j.id); if (i < 0) jobs.push(j); else jobs[i] = j; tell({ type: 'job', job: copy(j) }); };
  const papers = () => docs.sort((a, b) => b.at - a.at).map(({ name, at, text }) => ({ name, at, size: text.length, text: true })), told = () => tell({ type: 'docs', docs: papers() });
  const load = async k => { if (!files.has(k)) files.set(k, fetch(`demo/${k}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)); return files.get(k); };
  const byVoice = v => team.find(m => m.voice === v), named = t => team.find(m => new RegExp(`\\b${m.name.replace(/\W/g, '.')}\\b`, 'i').test(t));
  async function say(key, mate) {
    const line = LINES[key], m = mate ?? byVoice(line?.[0]) ?? team[0], mine = run; if (!m || !on) return;
    const t = ++turn; tell({ type: 'think', turn: t, mate: m.id }); const same = !!line && m.voice === line[0], k = same ? key : 'sample_' + m.voice, [audio] = await Promise.all([load(k), wait(key === 'hello' ? 250 : 650)]); if (mine !== run || !on) return;
    const done = new Promise(r => { over = r; }); tell({ type: 'say', turn: t, mate: m.id, i: 0, text: same ? line[1] : SAMPLE, audio, lips: clips[k] ?? [[0, 0, 0]] }); tell({ type: 'end', turn: t, mate: m.id }); await done; return mine === run;
  }
  const answerFor = m => LINES['not_' + m.voice] ? 'not_' + m.voice : 'x';
  async function sendMail() {
    const m = byVoice('af_heart') ?? team[0], j = { id: id(), n: 2, mateId: m.id, text: 'Answer Dana from Fernhill Café', state: 'work', step: 'Reading the message', asks: [], result: '', at: Date.now(), started: Date.now() };
    job(j); await wait(1600); j.step = 'Writing the reply'; job(j); await wait(1800);
    j.state = 'ask'; j.asks = [{ id: id(), title: 'Send message in Gmail?', yes: 'Send it', no: "Don't send", fields: [['to', 'dana@fernhill.example'], ['subject', 'Your order'], ['body', 'Hi Dana,\n\nyour order leaves today and arrives on Tuesday.\n\nHave a good day!']] }]; job(j); say('look');
  }
  async function heard(text, to) {
    run++; tell({ type: 'hush' }); tell({ type: 'heard', text }); const t = text.toLowerCase(), who = named(t) ?? team.find(m => m.id === to), rest = reply; reply = null;
    if (/good morning|everyone|everybody|team\b/.test(t)) { for (const k of ['morning1', 'morning2', 'morning3', 'morning4']) if (!await say(k)) return; }
    else if (/how (does|do)|work\?|what is this|real/.test(t)) await say('how');
    else if (/what can|who are you|who is who/.test(t)) await say('who');
    else if (/waiting|customer|repl(y|ies)|mail|message/.test(t) && !/send|answer dana/.test(t)) { if (await say('wait')) reply = 'mail'; tell({ type: 'chips', chips: ['Yes, answer Dana', ...SUGGEST.slice(2)] }); return; }
    else if ((rest === 'mail' && /yes|sure|ok|please|do it/.test(t)) || /answer dana|send/.test(t)) { tell({ type: 'chips', chips: SUGGEST }); if (await say('send')) sendMail(); return; }
    else if (/invoice|money|paid|pay|late/.test(t)) await say('late');
    else if (/plan|day|today|calendar/.test(t) && !/every/.test(t)) await say('day');
    else if (/website|site|check|every/.test(t)) { const p = byVoice('am_puck') ?? team.at(-1); if (!p.routines.some(r => r.on)) { const r = p.routines[0]; if (r) Object.assign(r, routine({ ...r, on: true })); else p.routines.push(routine({ text: 'Open my website and check that the main pages load.', when: { kind: 'daily', time: '07:00' } })); save(); } await say('check', p); }
    else { const m = who ?? team[0]; await say(answerFor(m), m); }
    tell({ type: 'chips', chips: SUGGEST });
  }
  async function pretend(mate, text) {
    const j = { id: id(), n: jobs.length + 1, mateId: mate.id, text, state: 'work', step: 'Getting started', asks: [], result: '', at: Date.now(), started: Date.now() }; job(j); if (on) say(LINES['task_' + mate.voice] ? 'task_' + mate.voice : 'x', mate);
    await wait(4200); if (j.state === 'work') job(Object.assign(j, { state: 'ok', ended: Date.now(), result: 'This is the demo, so nothing was really done. On your computer, the result stands here.' }));
  }
  const find = x => { const m = team.find(y => y.id === x); if (!m) throw new Error('This teammate was not found.'); return m; }, j = x => jobs.find(y => y.id === x);
  const api = {
    save: ({ mate: m }) => { const i = team.findIndex(x => x.id === m.id), c = full({ ...team[i], ...m }); if (i < 0) { c.routines.forEach(r => Object.assign(r, { on: false, next: null })); team.push(c); } else team[i] = c; save(); return copy(c); },
    remove: ({ id: x }) => { team = team.filter(m => m.id !== x); jobs = jobs.filter(y => y.mateId !== x); save(); }, settings: s => { Object.assign(settings, s); },
    task: ({ mateId, text, when }) => { const m = find(mateId); if (when.kind === 'now') { pretend(m, text); return; } m.routines.push(routine({ text, when })); save(); },
    routine: ({ mateId, id: x, on: o, remove, now: n, text, when }) => { const m = find(mateId), r = m.routines.find(y => y.id === x); if (n) { pretend(m, r.text); return; } m.routines = remove ? m.routines.filter(y => y !== r) : m.routines.map(y => y === r ? routine({ ...r, on: o ?? r.on, text: text ?? r.text, when: when ?? r.when }) : y); save(); },
    decide: ({ job: x, yes }) => { const y = j(x); job(Object.assign(y, { state: yes ? 'ok' : 'fail', asks: [], ended: Date.now(), result: yes ? 'The message to Dana was sent.' : 'You did not want to send it. The draft is kept.' })); run++; tell({ type: 'hush' }); say(yes ? 'sent' : 'kept'); },
    stop: ({ job: x }) => job(Object.assign(j(x), { state: 'fail', asks: [], ended: Date.now(), result: 'You stopped this task.' })), drop: ({ job: x }) => { jobs = jobs.filter(y => y.id !== x); tell({ type: 'gone', id: x }); }, again: ({ job: x }) => { const y = j(x); api.drop({ job: x }); pretend(find(y.mateId), y.text); },
    doc: ({ name }) => { const d = docs.find(x => x.name === name); if (!d) throw new Error('This document is no longer there.'); return copy(d); }, docdrop: ({ name }) => { docs = docs.filter(d => d.name !== name); told(); },
    docsave: ({ name, text, at }) => { if (!/\.\w+$/.test(name)) name += '.md'; if (!at && docs.some(d => d.name === name)) throw new Error('There is already a document with this name.'); docs = [{ name, text, at: Date.now() }, ...docs.filter(d => d.name !== name)]; told(); return { name, at: docs[0].at }; },
    sample: async ({ voice }) => ({ audio: await load('sample_' + voice), lips: clips['sample_' + voice] ?? [[0, 0, 0]] }),
    apps: () => ['claude.ai Gmail', 'claude.ai Google Calendar', 'claude.ai Slack', 'claude.ai Notion', 'QuickBooks'].map(name => ({ name, ok: true })),
    invent: async ({ wish }) => { await wait(900); const all = [...TEMPLATES.slice(4), ...TEMPLATES.slice(0, 4)], w = wish.toLowerCase(), t = copy(all.find(x => w.includes(x.role.toLowerCase().slice(0, 5)) && !team.some(m => m.name === x.name)) ?? all.find(x => !team.some(m => m.name === x.name)) ?? all[0]); return { ...t, job: wish.trim(), routines: [] }; },
    export: ({ id: x }) => { const { name, role, job: work, voice, look, routines } = find(x); return { format: 'ai-team-call/teammate@1', name, role, job: work, voice, look, routines: routines.map(({ text, when }) => ({ text, when })) }; },
    import: ({ file }) => { if (!String(file?.format).startsWith('ai-team-call/teammate@1')) throw new Error('This is not a teammate file.'); return api.save({ mate: { ...file, id: undefined, can: {}, notes: '' } }); }, folder: () => ({ path: '/Documents/Customers' }), check() {}, load() {}, reply() {},
  };
  setTimeout(() => tell({ type: 'state', team: copy(team), settings, jobs: copy(jobs), docs: papers(), voices: VOICES, hearing: { parakeet: { label: 'Most accurate', size: 488140948 }, moonshine: { label: 'Smaller and faster', size: 250807309 } }, speech: { live: true, toLoad: 0 }, claude: { installed: true, signedIn: true } }));
  return {
    pcm() {}, async api(name, b = {}) { return (await api[name](copy(b))) ?? {}; },
    async send(m) {
      if (m.type === 'join') { on = true; run++; tell({ type: 'chips', chips: SUGGEST }); await say(calls++ ? 'again' : 'hello'); }
      if (m.type === 'leave') { on = false; run++; over?.(); } if (m.type === 'hi') { const x = team.find(y => y.id === m.mate); run++; over?.(); tell({ type: 'hush' }); if (x) say('sample_' + x.voice, x); } if (m.type === 'text') heard(m.text, m.to); if (m.type === 'hush') { run++; over?.(); } if (m.type === 'played') { const o = over; over = null; o?.(); }
    },
  };
}
