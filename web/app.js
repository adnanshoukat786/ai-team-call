import { Character, SHAPES, TOPS, EYES, tint, ink } from './character.js';
import { Player, Mic, sound } from './audio.js';
import { TEMPLATES } from './templates.js';
import { live } from './live.js';
import { paper, sheet } from './paper.js';

const $ = s => document.querySelector(s), root = $('#app');
/** Builds page parts. Text always goes in as text, never as HTML. */
function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b); else if (k === 'class') el.classList.add(...v.split(' ').filter(Boolean)); else if (k in el && !['list', 'form'].includes(k)) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat(9).filter(x => x != null && x !== false)); return el;
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], COLORS = ['#ff6a3d', '#2f6bff', '#f7b500', '#12a87b', '#d8478f', '#7a5cf0', '#8cc63f'];
const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), day = t => { const d = new Date(t), n = new Date(), k = Math.round((new Date(d).setHours(0, 0, 0, 0) - n.setHours(0, 0, 0, 0)) / 864e5); return k === 0 ? 'today' : k === 1 ? 'tomorrow' : k === -1 ? 'yesterday' : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }); };
const at = t => clock(new Date(`2027-01-01T${t}`)), EVERY = { 30: 'Every 30 minutes', 60: 'Every hour', 120: 'Every 2 hours', 240: 'Every 4 hours' };
const whenText = w => w.kind === 'hours' ? `${EVERY[w.every]}, ${at(w.time)} to ${at(w.until)}${w.weekend ? '' : ', weekdays'}` : ({ daily: 'Every day', weekdays: 'Every weekday', weekly: `Every ${DAYS[w.day]}`, once: w.date && day(new Date(w.date + 'T12:00')).replace(/^./, c => c.toUpperCase()) }[w.kind] + ` at ${at(w.time)}`);
const mb = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.round(n / 1e6) + ' MB';
const LABEL = { round: 'Round', square: 'Block', pill: 'Pill', star: 'Star', drop: 'Drop', cloud: 'Cloud', none: 'None', antenna: 'Antenna', ears: 'Ears', curls: 'Curls', leaf: 'Leaf', horns: 'Horns', glasses: 'Glasses', sleepy: 'Relaxed', wide: 'Big' };
let toastTimer; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), Math.max(3500, t.length * 75)); };

const S = { team: [], settings: {}, jobs: [], speech: {}, claude: {}, voices: {}, hearing: {}, docs: [] };
const demo = new URLSearchParams(location.search).has('demo') || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const ui = { page: 'call', edit: null, main: null, inCall: false, micOn: false, open: new Set(), offline: false, adding: false };
const mate = id => S.team.find(m => m.id === id);
const act = async (name, body, done) => { try { const r = await net.api(name, body); done?.(r); return r; } catch (e) { toast(e.message); } };

/* ---------- the call ---------- */
const seats = new Map(); let speaking = null, cap, heardCap;
const player = new Player({
  start(c) { if (c.i) ui.doing = ''; const s = seats.get(c.mate); speaking = c.mate; if (s) s.char.talk = c.mouth; bubble(c.text); },
  stop(c) { const s = seats.get(c.mate); if (s) s.char.talk = null; if (ui.doing && !player.queue.length) bubble('…', 'keep'); },
  done(turn) { speaking = null; net.send({ type: 'played', turn }); setTimeout(() => { if (!speaking && !player.now) bubble(''); }, 2600); },
});
const mic = new Mic(b => net.pcm(b), l => $('.mic')?.style.setProperty('--loud', ui.micOn ? Math.min(1, l * 2.2) : 0));
function seat(m) {
  let s = seats.get(m.id);
  if (!s) { const char = new Character(m.look), name = h('div.who'), badge = h('div.badge', { hidden: true }); s = { char, name, badge, el: h('button.seat', { type: 'button', onclick: () => { if (!ui.inCall) return join(m.id); if (ui.main !== m.id) { focus(m.id); net.send({ type: 'hi', mate: m.id }); } } }, char.canvas, name, badge) }; s.el.style.viewTransitionName = 'seat-' + m.id; seats.set(m.id, s); }
  s.char.look = m.look; s.name.replaceChildren(m.name, h('small', {}, m.role)); s.el.style.setProperty('--c', tint(m.look.color)); s.el.setAttribute('aria-label', `${m.name}, ${m.role}`);
  s.el.classList.toggle('main', m.id === ui.main); return s;
}
function focus(id) {
  if (!mate(id) || ui.main === id) return; const go = () => { ui.main = id; for (const m of S.team) seats.get(m.id)?.el.classList.toggle('main', m.id === id); if (cap?.isConnected) seats.get(id)?.el.append(cap); const i = $('#say'); if (i) i.placeholder = hintText(); };
  if (document.startViewTransition && ui.page === 'call' && !document.hidden) { const v = document.startViewTransition(go); for (const x of [v.ready, v.finished]) x.catch(() => {}); } else go();
}
function bubble(text, kind = '') {
  cap?.remove(); cap = null; if (kind !== 'keep') { heardCap?.remove(); heardCap = null; } if (!text) return;
  cap = text === '…' ? h('div.cap.dots', {}, h('i'), h('i'), h('i'), ui.doing ? h('span', {}, ui.doing) : '') : h('div.cap', {}, text); seats.get(ui.main)?.el.append(cap);
}
const hintText = () => ui.inCall ? (ui.micOn ? `Talk, or type to ${mate(ui.main)?.name ?? 'your team'}` : `Type to ${mate(ui.main)?.name ?? 'your team'}`) : 'Start the call to talk or type';
function moods() {
  for (const m of S.team) {
    const s = seats.get(m.id); if (!s) continue; const js = S.jobs.filter(j => j.mateId === m.id), ask = js.find(j => ['ask', 'question'].includes(j.state)), run = js.find(j => j.state === 'work');
    s.char.mood = s.thinking ? 'thinking' : ui.hearing && m.id === ui.main ? 'listening' : run && m.id !== ui.main ? 'working' : 'idle';
    s.badge.hidden = !ask && !run; s.badge.classList.toggle('hot', !!ask); if (ask) s.badge.textContent = 'Needs you'; else if (run) { const t = Math.max(0, Math.floor((Date.now() - (run.started ?? run.at)) / 1000)); s.badge.textContent = `Working ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
  }
}
setInterval(moods, 1000);

function drawCall() {
  if (!mate(ui.main)) ui.main = S.team[0]?.id;
  for (const [id, s] of seats) if (!mate(id)) { s.char.drop(); seats.delete(id); }
  const others = S.team.length - 1, plus = others < 6, cols = Math.max(1, Math.min(6, others + (plus ? 1 : 0))), rows = Math.ceil((others + (plus ? 1 : 0)) / 6);
  const stage = h('div.stage', { style: { '--cols': cols, '--few': Math.min(3, cols), '--tile': rows > 2 ? '96px' : rows > 1 ? '132px' : 'clamp(130px,22vh,196px)' } }, S.team.map(m => seat(m).el), plus && h('button.add', { onclick: () => { ui.page = 'team'; ui.edit = 'new'; draw(); } }, h('b', {}, '+'), 'Add teammate'));
  root.replaceChildren(h('main.call', { class: demo ? 'demo' : '' }, demo && ribbon(), stage, h('aside.card', { id: 'tasks' }), bar())); drawTasks(); chips(); moods();
  document.querySelectorAll('.go').forEach(x => x.remove()); if (!ui.inCall) seats.get(ui.main).el.append(h('div.go', {}, h('span.b.k', {}, 'Start call'), h('small', {}, canCall() ? 'Then just talk. You can also type.' : 'First finish the steps on the right.')));
}
const ribbon = () => h('div.ribbon', {}, h('div', {}, h('h1', {}, 'AI Team Call, a voice call with your own AI agents'), h('p', {}, 'This is a demo with an invented company. The real app is open source, runs on your computer and really does the work.')), h('a', { href: 'https://github.com/adnanshoukat786/ai-team-call' }, 'Get it on GitHub'));
function bar() {
  const inp = h('input', { id: 'say', placeholder: hintText(), disabled: !ui.inCall, autocomplete: 'off', 'aria-label': 'Message' });
  const go = e => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; inp.value = ''; say(t); };
  return h('form.bar.card', { onsubmit: go },
    ui.inCall && !demo && h('button.mic', { type: 'button', class: ui.micOn ? 'k' : '', 'aria-pressed': ui.micOn, onclick: toggleMic, title: S.speech.live ? '' : 'Load the voices first' }, h('i'), ui.micOn ? 'Mic on' : 'Mic off'), inp,
    h('button', { type: 'button', onclick: () => { ui.page = 'team'; ui.edit ??= S.team[0].id; draw(); } }, h('span', {}, 'Team'), h('span.more', {}, 'settings')),
    ui.inCall ? h('button.r', { type: 'button', onclick: leave }, h('span', {}, 'Leave'), h('span.more', {}, 'call')) : h('button.k', { type: 'button', onclick: () => join(), disabled: !canCall() }, 'Start call'));
}
const CHIPS = ['Good morning, everyone', 'What can you do for me?', 'Plan my day'];
function chips(list = S.chips ?? (ui.fresh ? CHIPS : null)) {
  document.querySelectorAll('.chips').forEach(x => x.remove()); if (!ui.inCall || !list?.length || ui.page !== 'call') return;
  $('.bar')?.prepend(h('div.chips', {}, list.map(t => h('button', { type: 'button', onclick: () => say(t) }, t))));
}
function say(text) { if (!ui.inCall) return; ui.fresh = false; if (!demo) document.querySelectorAll('.chips').forEach(x => x.remove()); net.send({ type: 'text', text, ...(route(text) ? {} : { to: ui.picked === ui.main ? ui.main : undefined }) }); }
const route = t => S.team.some(m => new RegExp(`(^|\\P{L})${m.name.replace(/[^\p{L}\p{N} ]/gu, '.')}($|\\P{L})`, 'iu').test(t)) || /\b(everyone|everybody|team|all of you)\b/i.test(t);
const canCall = () => !ui.offline && (demo || S.claude.signedIn);
async function join(first) {
  if (!canCall()) return toast('Sign in to Claude Code first. The steps are next to the tasks.');
  sound(); ui.inCall = true; ui.since = Date.now(); ui.fresh = true; if (typeof first === 'string' && mate(first)) ui.main = first; draw();
  if (!demo && S.speech.live) await Promise.race([toggleMic(), new Promise(r => setTimeout(r, 1800))]);      // the microphone first, then nothing of the greeting gets lost
  if (ui.inCall) net.send({ type: 'join', mate: ui.main });
}
async function toggleMic() {
  if (ui.micOn) { mic.mute(); ui.micOn = false; net.send({ type: 'mute' }); return draw(); }
  if (!S.speech.live) return toast('Load the voices first. Until then you can type.');
  try { await mic.start(); ui.micOn = true; } catch { toast('The microphone is blocked. Allow it in your browser next to the address. Until then you can type.'); } draw();
}
function leave() { net.send({ type: 'leave' }); mic.stop(); player.hush(); bubble(''); document.querySelectorAll('.chips').forEach(x => x.remove()); Object.assign(ui, { inCall: false, micOn: false }); draw(); }
addEventListener('keydown', e => { if (e.key === 'Escape' && ui.page === 'call' && player.now) { player.hush(); net.send({ type: 'hush' }); } });

/* ---------- tasks ---------- */
function drawTasks() {
  const box = $('#tasks'); if (!box) return; if (box.contains(document.activeElement) && /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName)) { ui.later = true; return; } const top = box.scrollTop;
  const by = (...s) => S.jobs.filter(j => s.includes(j.state)).sort((a, b) => (b.ended ?? b.at) - (a.ended ?? a.at)), name = j => mate(j.mateId)?.name ?? 'Former teammate';
  const plan = S.team.flatMap(m => m.routines.filter(r => r.on && r.next).map(r => ({ m, r }))).sort((a, b) => a.r.next - b.r.next), ended = by('ok', 'fail').slice(0, 30), setup = !demo && needs(), any = S.jobs.length || plan.length;
  box.replaceChildren(...(setup.length ? [h('h2', {}, S.settings.onboarded ? 'For a better team' : 'Before your first call'), ...setup] : []),
    h('header', {}, h('h2', {}, 'Tasks'), !ui.adding && h('button', { onclick: () => { ui.adding = true; drawTasks(); } }, 'New task')),
    ui.adding ? taskForm({ pick: true, done: () => { ui.adding = false; document.activeElement?.blur(); drawTasks(); } }) : '',
    ...by('ask').flatMap(j => j.asks.map(a => h('div.t.q', {}, h('small', {}, `${name(j)} asks first`), h('h3', {}, a.title), a.fields.length ? h('dl', { tabIndex: 0 }, a.fields.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])) : '', h('div.acts', {}, h('button', { onclick: () => act('decide', { job: j.id, ask: a.id, yes: true }) }, a.yes ?? 'Yes, do it'), h('button.no', { onclick: () => act('decide', { job: j.id, ask: a.id, yes: false }) }, a.no ?? 'No'))))),
    ...by('question').map(j => { const t = h('textarea', { placeholder: 'Your answer', 'aria-label': 'Your answer' }); return h('div.t.q', {}, h('small', {}, `${name(j)} has a question`), h('h3', {}, j.result), t, h('div.acts', {}, h('button', { onclick: () => t.value.trim() && act('reply', { job: j.id, text: t.value }) }, 'Answer'), h('button.no', { onclick: () => act('stop', { job: j.id }) }, 'Stop task'))); }),
    ...by('missed').map(j => h('div.t', {}, h('small', {}, j.offered ? `${name(j)} suggests` : `${name(j)}, missed ${day(j.at)} at ${clock(j.at)}`), h('h3', {}, j.text), h('div.acts', {}, h('button', { onclick: () => act('again', { job: j.id }) }, 'Do it now'), h('button', { onclick: () => act('drop', { job: j.id }) }, 'Skip')))),
    ...by('work', 'wait').map(j => h('div.t', { style: { '--dot': mate(j.mateId)?.look.color ?? '#1c1a24' } }, h('small', {}, j.state === 'wait' ? `${name(j)}, next in line` : `${name(j)}: ${j.step || 'Working'}`), h('h3', {}, j.text), j.state === 'work' && h('div.run', {}, h('i')), h('div.acts', {}, h('button', { onclick: () => act('stop', { job: j.id }) }, 'Stop')))),
    ...plan.slice(0, 5).map(({ m, r }) => h('div.t', {}, h('small', {}, `${m.name}, ${day(r.next)} at ${clock(r.next)}`), h('h3', {}, r.text))),
    ...ended.map(j => h('details.t', { class: j.state === 'fail' ? 'bad' : '', open: ui.open.has(j.id), ontoggle: e => e.target.open ? ui.open.add(j.id) : ui.open.delete(j.id) }, h('summary', {}, h('small', {}, `${name(j)}, ${j.state === 'ok' ? 'done' : 'not done'} ${day(j.ended ?? j.at)} at ${clock(j.ended ?? j.at)}${j.checked === 'ok' ? ', checked' : j.checked === 'open' ? ', check unclear' : ''}`), h('h3', {}, j.text)), h('div.out', {}, j.result), h('div.acts', {}, (j.docs ?? []).filter(n => S.docs.some(d => d.name === n)).map(n => h('button.k', { onclick: () => openDoc(n) }, `Open ${title(n)}`)), h('button', { onclick: () => act('again', { job: j.id }) }, 'Do it again'), h('button', { onclick: () => act('drop', { job: j.id }) }, 'Remove')))),
    any || ui.adding ? '' : h('p.empty', {}, 'Nothing here yet. Ask for something in the call, or plan a task with a time.'));
  if (S.docs.length || !setup.length) box.append(h('header', { style: { 'margin-top': '10px' } }, h('h2', {}, 'Documents'), h('button', { onclick: () => openDoc() }, S.docs.length ? 'Show all' : 'New')), ...S.docs.slice(0, 3).map(docRow));
  box.scrollTop = top;
}
addEventListener('focusout', () => setTimeout(() => { if (ui.later) { ui.later = false; drawTasks(); } }));
const FITS = [[/custom|client|support|sales|mail/i, /mail|outlook|slack|intercom|zendesk|hubspot|shopify|upwork|whatsapp/i], [/money|financ|invoice|account|buch/i, /stripe|quickbooks|xero|lexware|sevdesk|paypal|shopify|fortnox|gmail/i], [/plan|assist|office|organi/i, /calendar|gmail|notion|todoist|linear|asana|drive|docs/i], [/web|site|seo|shop/i, /hosting|wordpress|bakery|shopify|vercel|cloudflare|netlify|search console|analytics/i], [/research|writ/i, /notion|drive|docs/i]];
/** What is still missing before a call makes sense. */
function needs() {
  const out = [], s = S.speech, c = S.claude;
  if (ui.offline) return [h('div.step', {}, h('h3', {}, 'The app is not running'), h('p', {}, 'Start it again in the terminal, the same way as before. This page connects by itself.'))];
  if (!c.checking && !c.installed) out.push(h('div.step', {}, h('h3', {}, 'Install Claude Code'), h('p', {}, 'Your team thinks and works with Claude Code, which runs on your computer. Paste this into the terminal, then type claude and sign in.'), h('code', {}, navigator.platform.startsWith('Win') ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'), h('button.k', { onclick: () => act('check') }, 'Check again')));
  else if (!c.checking && !c.signedIn) out.push(h('div.step', {}, h('h3', {}, 'Sign in to Claude Code'), h('p', {}, 'Type this in the terminal and follow the steps. AI Team Call never sees your password.'), h('code', {}, 'claude auth login'), h('button.k', { onclick: () => act('check') }, 'Check again')));
  if (!S.settings.onboarded) { const i = h('input', { value: S.settings.me ?? '', placeholder: 'Your first name', 'aria-label': 'Your first name', oninput: () => { S.settings.me = i.value; clearTimeout(ui.nameTimer); ui.nameTimer = setTimeout(() => act('settings', { me: i.value }), 900); } }); out.push(h('div.step', {}, h('h3', {}, 'What should your team call you?'), i)); }
  const fit = S.apps && !S.settings.appsAsked && !S.team.some(m => m.can.apps.length) ? S.team.map(m => [m, S.apps.filter(a => a.ok && (FITS.find(([r]) => r.test(m.role))?.[1].test(a.name))).slice(0, 4)]).filter(([, a]) => a.length) : [];
  if (c.signedIn && !S.apps && !ui.appsAsked && !S.settings.appsAsked) { ui.appsAsked = true; act('apps', {}, r => { S.apps = Array.isArray(r) ? r : []; drawTasks(); }); }
  if (fit.length) {
    const on = new Set(fit.flatMap(([m, a]) => a.map(x => m.id + '|' + x.name)));
    out.push(h('div.step', {}, h('h3', {}, 'Let your team look things up'), h('p', {}, 'Then they really know what is going on. They only look by themselves. Before they send or change anything, they ask you.'), fit.map(([m, a]) => h('div', {}, h('b', {}, m.name), h('div.ch', { style: { '--on': m.look.color, '--onink': ink(m.look.color), 'margin-top': '5px' } }, a.map(x => h('button.y', { style: { background: '' }, 'aria-pressed': true, onclick: e => { const k = m.id + '|' + x.name, yes = !on.has(k); yes ? on.add(k) : on.delete(k); e.currentTarget.classList.toggle('y', yes); e.currentTarget.setAttribute('aria-pressed', yes); } }, x.name.replace(/^claude\.ai /, '')))))),
      h('div.ch', {}, h('button.k', { onclick: async e => { e.currentTarget.disabled = true; for (const [m, a] of fit) { const apps = a.map(x => x.name).filter(n => on.has(m.id + '|' + n)); if (apps.length) await act('save', { mate: { id: m.id, can: { ...m.can, apps } } }); } act('settings', { appsAsked: true }); } }, 'Allow'), h('button', { style: { background: '#fff' }, onclick: () => act('settings', { appsAsked: true }) }, 'Not now'))));
  }
  if (s.problem) out.push(h('div.step', {}, h('h3', {}, 'The voices are not ready'), h('p', {}, s.problem), h('button.k', { onclick: () => act('load') }, 'Try again')));
  else if (s.loading) out.push(h('div.step', {}, h('h3', {}, s.loading.text ?? `Loading the voices, ${mb(s.loading.done)} of ${mb(s.loading.total)}`), h('progress', s.loading.text ? {} : { max: s.loading.total, value: s.loading.done }), h('p', {}, 'You can already start the call and type.')));
  else if (!s.live && s.toLoad) { const pick = h('select', { 'aria-label': 'Hearing', onchange: () => act('settings', { hearing: pick.value }) }, Object.entries(S.hearing).map(([k, v]) => h('option', { value: k, selected: k === S.settings.hearing }, `${v.label} hearing, ${mb(v.size)}`))); out.push(h('div.step', {}, h('h3', {}, 'Load the voices'), h('p', {}, 'Hearing and speaking run on your computer, so your voice never leaves it. This is one download.'), pick, h('button.k', { onclick: () => act('load') }, `Download ${mb(s.toLoad)}`), h('small', {}, 'You can also start without it and type.'))); }
  return out;
}
const TOPICS = [[/\b(e-?mails?|mails?|inbox|messages?|repl(y|ies)|customers? wrote)\b/i, /mail|outlook|slack|intercom|zendesk|front|whatsapp/i, 'messages'], [/\b(calendar|appointments?|meetings?|my day|my week)\b/i, /calendar/i, 'your calendar'], [/\b(invoices?|payments?|unpaid|bookkeeping)\b/i, /stripe|quickbooks|xero|lexware|sevdesk|paypal|fortnox|shopify|gmail|drive/i, 'invoices'], [/\bslack\b/i, /slack/i, 'Slack'], [/\b(shop|orders?|products?)\b/i, /shopify|woo/i, 'the shop'], [/\bupwork\b/i, /upwork/i, 'Upwork'], [/\b(google )?(drive|docs?|sheets?)\b/i, /drive|docs/i, 'documents']];
/** A hint when a task needs an app that this teammate does not have. */
function needApp(text, m) {
  if (!S.apps || !m) return ''; const t = TOPICS.find(([r, a]) => r.test(text) && !m.can.apps.some(x => a.test(x))); if (!t) return '';
  const fit = S.apps.filter(a => a.ok && t[1].test(a.name)).sort((a, b) => /mail/i.test(b.name) - /mail/i.test(a.name))[0]; if (!fit) return t[2] === 'invoices' && m.can.folders.length ? '' : h('div.need', {}, `${m.name} cannot see ${t[2]} yet. Connect an app for it in Claude first.`);
  const name = fit.name.replace(/^claude\.ai /, ''); return h('div.need', {}, `${m.name} cannot see ${t[2]} yet.`, h('button', { type: 'button', onclick: async e => { const box = e.currentTarget.parentElement; const can = { ...m.can, apps: [...m.can.apps, fit.name] }; if (await act('save', { mate: { id: m.id, can } })) { m.can = can; box.remove(); toast(`${m.name} can look into ${name} now. Before sending or changing anything, ${m.name} asks you.`); } } }, `Allow ${name}`));
}
/** One form for new tasks and for changing old ones. */
function taskForm({ pick, mateId, old, done }) {
  const text = h('textarea', { placeholder: 'What should be done? For example: look for unpaid invoices and list them by date.', 'aria-label': 'What should be done?', value: old?.text ?? '' }), who = h('select', { 'aria-label': 'Who' }, S.team.map(m => h('option', { value: m.id, selected: m.id === ui.main }, m.name)));
  const kind = h('select', { 'aria-label': 'When', onchange: () => sync() }, [...(old ? [] : [['now', 'Now']]), ['once', 'Once'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['hours', 'Keep an eye on it']].map(([v, t]) => h('option', { value: v, selected: v === old?.when.kind }, t)));
  const date = h('input', { type: 'date', 'aria-label': 'Date', value: old?.when.date ?? new Date().toLocaleDateString('sv') }), dayOf = h('select', { 'aria-label': 'Day' }, [1, 2, 3, 4, 5, 6, 0].map(d => h('option', { value: d, selected: d === (old?.when.day ?? 1) }, DAYS[d]))), time = h('input', { type: 'time', 'aria-label': 'Time', value: old?.when.time ?? '09:00' });
  const every = h('select', { 'aria-label': 'How often' }, Object.entries(EVERY).map(([v, t]) => h('option', { value: v, selected: Number(v) === (old?.when.every ?? 60) }, t))), until = h('input', { type: 'time', 'aria-label': 'Until', value: old?.when.until ?? '17:00' }), days = h('select', { 'aria-label': 'On which days' }, [['', 'Weekdays'], ['1', 'Every day']].map(([v, t]) => h('option', { value: v, selected: !!v === !!old?.when.weekend }, t))), to = h('span.to', {}, 'to'), info = h('p.hint', {}, 'Looks again and again during these hours, and only speaks up when something is new. Every look uses a little of your Claude plan.');
  const sync = () => { date.hidden = kind.value !== 'once'; dayOf.hidden = kind.value !== 'weekly'; time.hidden = kind.value === 'now'; for (const x of [every, until, days, to, info]) x.hidden = kind.value !== 'hours'; }; sync();
  const ok = () => { if (!text.value.trim()) return text.focus(); const when = { kind: kind.value, time: time.value, date: date.value, day: Number(dayOf.value), ...(kind.value === 'hours' ? { every: Number(every.value), until: until.value, weekend: !!days.value } : {}) }; if (when.kind === 'hours' && when.until < when.time) return toast('The end must be later than the start.'); if (when.kind === 'once' && new Date(`${when.date}T${when.time}`) < Date.now()) return toast('This time is already over. Please choose a later one.'); document.activeElement?.blur(); act(old ? 'routine' : 'task', old ? { mateId, id: old.id, text: text.value, when, on: true } : { mateId: pick ? who.value : mateId, text: text.value, when }, done); };
  const hint = h('div'), check = () => hint.replaceChildren(needApp(text.value, mate(pick ? who.value : mateId))); text.addEventListener('input', check); who.addEventListener('change', check); check();
  setTimeout(() => text.focus());
  return h('div.new', {}, text, hint, h('div.row', {}, pick && who, kind, dayOf, date, every, days, time, to, until), info, h('div.acts', {}, h('button.k', { onclick: ok }, old ? 'Save' : 'Add task'), h('button.bare', { onclick: done }, 'Cancel')));
}

/* ---------- shared documents ---------- */
const title = n => n.replace(/\.(md|txt)$/i, ''), docRow = d => h('button.doc', { class: ui.page === 'docs' && ui.doc?.name === d.name ? 'on' : '', onclick: () => openDoc(d.name) }, h('span', {}, title(d.name)), h('small', {}, `${day(d.at).replace(/^./, c => c.toUpperCase())} at ${clock(d.at)}`));
async function openDoc(name) {
  if (ui.dirty && !confirmOnce()) return; ui.dirty = false; ui.page = 'docs'; ui.editing = false; name ??= S.docs[0]?.name; ui.doc = null; const d = S.docs.find(x => x.name === name);
  if (d?.text) ui.doc = await act('doc', { name }) ?? null; else if (d) ui.doc = { name, closed: true }; draw();
}
let warned = 0; const confirmOnce = () => { if (Date.now() - warned < 6000) return true; warned = Date.now(); toast('You have not saved your changes. Click again to leave without saving.'); return false; };
function drawDocs() {
  const d = ui.doc, back = () => { if (ui.dirty && !confirmOnce()) return; ui.dirty = false; ui.page = 'call'; draw(); }; let main;
  if (!d) main = h('section.card.paper', {}, h('div.empty', {}, h('h2', {}, 'Nothing here yet'), h('p', {}, 'Ask a teammate for a list, a plan or a text, and say that they should save it. Everyone in your team can read what is here.')));
  else if (ui.editing) {
    const name = h('input', { value: d.name ? title(d.name) : '', placeholder: 'Name of the document', disabled: !!d.name, 'aria-label': 'Name' }), text = h('textarea', { value: d.text, 'aria-label': 'Text', placeholder: 'For example: our prices, how we answer customers, what every teammate should know.', oninput: () => { ui.dirty = true; } });
    const ok = async () => { if (!name.value.trim()) return name.focus(); const r = await act('docsave', { name: d.name ?? name.value.trim(), text: text.value, at: d.at ?? 0 }); if (r) { ui.dirty = false; ui.editing = false; ui.doc = { ...r, text: text.value }; draw(); } };
    main = h('section.card.paper.edit', {}, h('div.top', {}, name, h('button.k', { onclick: ok }, 'Save'), h('button.bare', { onclick: () => { ui.dirty = false; ui.editing = false; if (!d.name) return openDoc(); draw(); } }, 'Cancel')), text); setTimeout(() => (d.name ? text : name).focus());
  } else {
    let sure = false; const asks = S.team.slice(0, 24), who = h('select', { 'aria-label': 'Who' }, asks.map(m => h('option', { value: m.id, selected: m.id === ui.main }, m.name))), q = h('input', { placeholder: 'Ask for a change, for example: make it shorter', 'aria-label': 'What should change?' });
    main = h('section.card.paper', {}, h('div.top', {}, h('h1', {}, title(d.name)), !d.closed && h('button', { onclick: () => { ui.editing = true; draw(); } }, 'Edit'), h('button.danger', { onclick: async e => { if (!sure) { sure = true; e.target.textContent = 'Really delete?'; return; } if (await act('docdrop', { name: d.name })) { S.docs = S.docs.filter(x => x.name !== d.name); openDoc(); } } }, 'Delete')),
      h('div.text', {}, d.closed ? h('p', {}, 'This kind of file opens in its own app. Use "Show the folder".') : /\.csv$/i.test(d.name) ? sheet(h, d.text) : /\.txt$/i.test(d.name) ? h('pre', {}, d.text) : paper(h, d.text)),
      h('form.ask', { onsubmit: e => { e.preventDefault(); if (q.value.trim()) act('task', { mateId: who.value, text: `In the shared document "${d.name}": ${q.value.trim()}`, when: { kind: 'now' } }, () => { toast(`${mate(who.value).name} is on it. The document updates here when it is done.`); q.value = ''; }); } }, who, q, h('button.k', {}, 'Ask')));
  }
  root.replaceChildren(h('main.set.docs', {}, h('nav.card', {}, h('h2', {}, 'Documents'), S.docs.map(docRow), h('button.k', { onclick: () => { if (ui.dirty && !confirmOnce()) return; ui.doc = { text: '' }; ui.editing = true; draw(); } }, 'New document'), h('div.end', {}, !demo && h('button', { onclick: () => act('docfolder') }, 'Show the folder'), h('button', { onclick: back }, ui.inCall ? 'Back to the call' : 'Close documents'))), main));
}

/* ---------- team settings ---------- */
let small = []; const mini = (look, size) => { const c = new Character(look, { still: true }); small.push(c); return c.canvas; };
let saveTimer, big; const saved = new Map();
function drawTeam() {
  for (const c of small) c.drop(); small = []; big?.drop(); big = null; const top = $('.form')?.scrollTop ?? 0, same = ui.was === ui.edit; ui.was = ui.edit;
  const nav = h('nav.card', {}, h('h2', {}, 'Your team'), S.team.map(m => h('button.p', { class: ui.edit === m.id ? 'on' : '', onclick: () => { ui.edit = m.id; ui.task = null; draw(); } }, h('div.av', { style: { '--c': tint(m.look.color) } }, mini(m.look)), h('span', {}, m.name, h('small', {}, m.role)))),
    h('button.k', { onclick: () => { ui.edit = 'new'; draw(); } }, 'Add teammate'), h('div.end', {}, h('button', { class: ui.edit === 'app' ? 'k' : '', onclick: () => { ui.edit = 'app'; draw(); } }, 'You and the app'), h('button', { onclick: () => { ui.page = 'call'; draw(); } }, ui.inCall ? 'Back to the call' : 'Close settings')));
  const m = mate(ui.edit); if (!m && !['new', 'app'].includes(ui.edit)) ui.edit = S.team[0].id;
  root.replaceChildren(h('main.set', {}, nav, ui.edit === 'new' ? newMate() : ui.edit === 'app' ? appForm() : editMate(mate(ui.edit)))); if (same) { const f = $('.form'); if (f) f.scrollTop = top; }
}
const sw = (on, label, set) => h('button.sw', { role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: e => { const v = e.target.getAttribute('aria-checked') !== 'true'; e.target.setAttribute('aria-checked', v); set(v); } });
const seg = (now, list, set, name) => h('select', { 'aria-label': name, onchange: e => set(e.target.value) }, list.map(([v, t]) => h('option', { value: v, selected: v === now }, t)));

function editMate(m) {
  const put = (x, redraw) => { Object.assign(m, x); clearTimeout(saveTimer); const body = { ...m }; delete body.routines; delete body.notes; if ('notes' in x) body.notes = x.notes; saveTimer = setTimeout(() => act('save', { mate: body }), redraw ? 0 : 450); if (redraw) drawTeam(); };
  const can = x => put({ can: { ...m.can, ...x } }, true), look = x => { put({ look: { ...m.look, ...x } }, true); big.cheer(); };
  big = new Character(m.look); const c = tint(m.look.color), set = (k, list) => h('div.row', {}, h('small', {}, { shape: 'Shape', top: 'Top', eyes: 'Eyes' }[k]), h('div.l', {}, list.map(v => h('button.sh', { class: m.look[k] === v ? 'sel' : '', title: LABEL[v], 'aria-label': LABEL[v], 'aria-pressed': m.look[k] === v, style: { '--c': c }, onclick: () => look({ [k]: v }) }, mini({ ...m.look, [k]: v })))));
  const playIt = async e => { const b = e.currentTarget, face = big; b.disabled = true; sound(); const r = await act('sample', { voice: m.voice, name: m.name }); b.disabled = false; if (r?.audio) { const p = new Player({ start: x => { face.talk = x.mouth; }, stop: () => { face.talk = null; }, done() {} }); p.add({ ...r, text: '' }); } };
  const appsBox = h('div.ch', {}); const fillApps = () => appsBox.replaceChildren(...[...new Set([...(S.apps ?? []).filter(a => a.ok).map(a => a.name), ...m.can.apps])].map(a => h('button', { class: m.can.apps.includes(a) ? 'y' : '', 'aria-pressed': m.can.apps.includes(a), onclick: () => can({ apps: m.can.apps.includes(a) ? m.can.apps.filter(x => x !== a) : [...m.can.apps, a] }) }, a.replace(/^claude\.ai /, ''))), S.apps && !S.apps.length && !m.can.apps.length ? h('span.hint', {}, 'No apps found yet.') : !S.apps ? h('span.hint', {}, 'Looking for your connected apps') : '');
  fillApps(); if (!S.apps && !ui.appsAsked) { ui.appsAsked = true; act('apps', {}, r => { S.apps = Array.isArray(r) ? r : []; if (ui.page === 'team' && mate(ui.edit)) drawTeam(); }); }
  const tog = (k, t, title) => h('button', { class: m.can[k] ? 'y' : '', title, 'aria-pressed': m.can[k], onclick: () => can({ [k]: !m.can[k] }) }, t), addFolder = async () => { const r = await act('folder', {}); if (r?.path) can({ folders: [...new Set([...m.can.folders, r.path])] }); };
  const typed = h('input', { placeholder: 'Or paste the path of a folder and press Enter', 'aria-label': 'Folder path', onkeydown: async e => { if (e.key === 'Enter' && typed.value.trim()) { const r = await act('folder', { path: typed.value.trim() }); if (r?.path) can({ folders: [...new Set([...m.can.folders, r.path])] }); } } });
  const inp = (k, max) => h('input', { id: 'f-' + k, value: m[k], maxLength: max, oninput: e => put({ [k]: e.target.value }) });
  let sure = false;
  return [h('section.pv', { style: { '--c': c } }, h('div.room', {}, big.canvas), h('div.pick', {},
    h('div.row', {}, h('small', {}, 'Color'), h('div.l', {}, COLORS.map(x => h('button.d', { class: m.look.color === x ? 'sel' : '', 'aria-label': 'Color ' + x, style: { '--c': x }, onclick: () => look({ color: x }) })), h('label.d.rain', { title: 'Any color', class: COLORS.includes(m.look.color) ? '' : 'sel' }, h('input', { type: 'color', 'aria-label': 'Any color', value: m.look.color, onchange: e => look({ color: e.target.value }) })))),
    set('shape', SHAPES), set('top', TOPS), set('eyes', EYES),
    h('div.row', {}, h('small', {}, 'Voice'), seg(m.voice, Object.entries(S.voices), v => put({ voice: v }), 'Voice'), h('button.k', { onclick: playIt }, 'Play')))),
  h('section.card.form', { style: { '--on': m.look.color, '--onink': ink(m.look.color) } }, h('div.two', {}, h('div', {}, h('label', { htmlFor: 'f-name' }, 'Name'), inp('name', 24)), h('div', {}, h('label', { htmlFor: 'f-role' }, 'Role'), inp('role', 40))),
    h('div', {}, h('label', { htmlFor: 'f-job' }, `What should ${m.name} take care of?`), h('textarea', { id: 'f-job', value: m.job, maxLength: 4000, oninput: e => put({ job: e.target.value }) })),
    h('div', {}, h('div.lab', {}, `What can ${m.name} use?`), h('div.ch', {}, tog('web', 'Web search', 'Search and read public pages'), tog('browser', 'Your browser', 'Uses Chrome with the Claude extension. Every click asks you first.'), tog('files', 'Change files', 'Only inside the folders below'), tog('terminal', 'Run commands', 'For technical work. Every command that changes something asks you first.')),
      h('div.lab', { style: { 'margin-top': '16px' } }, 'Folders'), h('div.ch', {}, m.can.folders.map(f => h('button.y', { title: f + ' (click to remove)', onclick: () => can({ folders: m.can.folders.filter(x => x !== f) }) }, f.split(/[\\/]/).filter(Boolean).pop())), h('button', { onclick: addFolder }, 'Add a folder')), !demo && /Mac/.test(navigator.platform) ? '' : demo ? '' : typed,
      h('div.lab', { style: { 'margin-top': '16px' } }, 'Apps'), appsBox, h('p.hint', {}, 'Apps come from your own Claude account, for example Gmail, Slack or Notion. ', h('a', { href: 'https://claude.ai/customize/connectors', target: '_blank', rel: 'noreferrer' }, 'Connect more apps'), '. Then ', h('a', { href: '#', onclick: e => { e.preventDefault(); S.apps = null; drawTeam(); act('apps', { again: true }, r => { S.apps = r; drawTeam(); }); } }, 'look again'), '.')),
    h('div', {}, h('label', {}, 'When does ' + m.name + ' ask you first?'), seg(m.ask, [['normal', 'Before sending, deleting, paying, and running commands'], ['careful', 'Before every change, also to files']], v => put({ ask: v }), 'When to ask'), h('p.hint', {}, 'You see exactly what will happen and click yes or no. This cannot be switched off.')),
    h('div', {}, h('h2', { style: { margin: '8px 0 12px' } }, `${m.name}'s tasks`), m.routines.map(r => ui.task === r.id ? h('div', { style: { 'margin-bottom': '8px' } }, taskForm({ mateId: m.id, old: r, done: () => { ui.task = null; drawTeam(); } })) : h('div.rt', {}, h('button.tx', { title: 'Change this task', onclick: () => { ui.task = r.id; drawTeam(); } }, r.text), h('small', {}, whenText(r.when)), sw(r.on, 'On', v => act('routine', { mateId: m.id, id: r.id, on: v })), h('div.full', {}, needApp(r.text, m)), h('div.full.ch', {}, h('button', { onclick: () => act('routine', { mateId: m.id, id: r.id, now: true }, () => toast(`${m.name} starts now.`)) }, 'Do it now'), h('button', { onclick: () => { ui.task = r.id; drawTeam(); } }, 'Change'), h('button.danger', { onclick: () => act('routine', { mateId: m.id, id: r.id, remove: true }) }, 'Remove')))),
      ui.task === 'new' ? taskForm({ mateId: m.id, done: () => { ui.task = null; drawTeam(); } }) : h('button', { onclick: () => { ui.task = 'new'; drawTeam(); } }, 'Add a task'), h('p.hint', {}, 'Tasks with a time run while the app is open. If it was closed, you are asked before a missed task starts.')),
    h('div', {}, h('label', { htmlFor: 'f-notes' }, `What ${m.name} remembers`), h('textarea', { id: 'f-notes', value: m.notes, placeholder: 'Nothing yet. Things you ask the team to remember appear here.', oninput: e => put({ notes: e.target.value }) })),
    h('div.ch', {}, h('button', { onclick: () => act('export', { id: m.id }, f => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(f, null, 2)], { type: 'application/json' })), download: `${m.name.toLowerCase().replace(/\W+/g, '-')}.teammate.json` }); a.click(); toast('Saved without your folders, apps and notes, so you can share it.'); }) }, 'Share as a file'),
      h('button.danger', { disabled: S.team.length < 2, onclick: e => { if (!sure) { sure = true; e.target.textContent = `Really remove ${m.name}?`; return; } const id = m.id; ui.edit = S.team.find(x => x.id !== id).id; act('remove', { id }); } }, 'Remove from the team')))];
}
function newMate() {
  const wish = h('textarea', { placeholder: 'For example: someone who watches the prices of my competitors and tells me every Monday what changed.', 'aria-label': 'Describe the teammate' }), file = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => { try { const r = await act('import', { file: JSON.parse(await file.files[0].text()) }); if (r) { ui.edit = r.id; toast(`${r.name} has joined. Apps, folders and tasks are off until you switch them on.`); draw(); } } catch { toast('This file could not be read.'); } } });
  const add = async m => { const names = new Set(S.team.map(x => x.name)); let name = m.name, i = 2; while (names.has(name)) name = `${m.name} ${i++}`; const body = { ...m, name }; delete body.id; const r = await act('save', { mate: body }); if (r) { if (!mate(r.id)) S.team.push(r); ui.edit = r.id; draw(); } };
  const make = h('button.k', { onclick: async () => { if (!wish.value.trim()) return wish.focus(); make.disabled = true; make.textContent = 'Creating your teammate'; const m = await act('invent', { wish: wish.value }); if (m) return add(m); make.disabled = false; make.textContent = 'Create teammate'; } }, 'Create teammate');
  return h('section.card.form.wide', {}, h('div', {}, h('h2', { style: { 'margin-bottom': '12px' } }, 'Describe who you need'), wish, h('div', { style: { 'margin-top': '12px' } }, make)), h('div', {}, h('h2', { style: { 'margin-bottom': '12px' } }, 'Or start with one of these'), h('div.tpl', {}, TEMPLATES.map(t => h('button', { style: { '--c': tint(t.look.color) }, onclick: () => add(t) }, mini(t.look), t.name, h('small', {}, t.role))), h('button', { style: { '--c': 'var(--bg)' }, onclick: () => add({ name: 'Sam', role: 'Helper', job: '', voice: 'am_michael', look: { color: '#d8478f', shape: 'drop', top: 'none', eyes: 'round' } }) }, mini({ color: '#a9a4b2', shape: 'round', top: 'none', eyes: 'round' }), 'Empty', h('small', {}, 'Set everything yourself')))),
    h('div', {}, h('button', { onclick: () => file.click() }, 'Open a shared teammate file'), file));
}
function appForm() {
  const s = S.settings, put = x => { Object.assign(s, x); clearTimeout(saveTimer); saveTimer = setTimeout(() => act('settings', x), 450); }, opt = (t, d, c) => h('div.opt', {}, h('div', {}, t, h('small', {}, d)), c), models = [['haiku', 'Fastest'], ['sonnet', 'Balanced'], ['opus', 'Smartest, uses more of your plan']];
  return h('section.card.form.wide', {}, h('h2', {}, 'About you'), h('div', {}, h('label', { htmlFor: 'f-me' }, 'Your first name'), h('input', { id: 'f-me', value: s.me ?? '', oninput: e => put({ me: e.target.value }) })), h('div', {}, h('label', { htmlFor: 'f-about' }, 'What should every teammate know?'), h('textarea', { id: 'f-about', value: s.about ?? '', placeholder: 'For example: what your company does, how you like to work, and how you write to customers.', oninput: e => put({ about: e.target.value }) })),
    h('h2', { style: { 'margin-top': '8px' } }, 'The call'), opt('Stop when I speak', 'You can interrupt a teammate at any time. Switch it off if speakers and echo cause trouble.', sw(s.bargeIn, 'Stop when I speak', v => put({ bargeIn: v }))), h('div', {}, h('div.lab', {}, 'Hearing'), seg(s.hearing, Object.entries(S.hearing).map(([k, v]) => [k, `${v.label}, ${mb(v.size)}`]), v => put({ hearing: v }), 'Hearing')), opt('Write notes after a call', 'Short notes with what was decided and who does what, saved in your documents.', sw(s.recap, 'Write notes after a call', v => put({ recap: v }))), opt('Tell me when I am in another window', 'A message from your browser when a task is done or needs you.', sw(telling(), 'Tell me when I am in another window', async v => { if (v && await Notification.requestPermission?.() !== 'granted') { toast('Your browser does not allow messages from this page. You can change that next to the address.'); v = false; } localStorage.setItem('tell', v ? '1' : ''); if (!v) draw(); })), h('div', {}, h('div.lab', {}, 'Claude model for talking'), seg(s.voiceModel, models, v => put({ voiceModel: v }), 'Model for talking')),
    h('h2', { style: { 'margin-top': '8px' } }, 'The work'), opt('Check finished work', 'A second Claude looks at every task that changed something. Safer, but uses more of your plan.', sw(s.check, 'Check finished work', v => put({ check: v }))), h('div', {}, h('div.lab', {}, 'Claude model for tasks'), seg(s.workModel, models, v => put({ workModel: v }), 'Model for tasks')),
    h('p.hint', {}, demo ? 'In the demo, nothing leaves your browser.' : `Claude Code: ${S.claude.signedIn ? `signed in${S.claude.how ? ` (${S.claude.how})` : ''}` : 'not signed in'}. Voices: ${S.speech.live ? 'ready' : 'not loaded'}. Your team, tasks and models are saved in the folder .ai-team-call in your home folder.`));
}

/* ---------- messages from the app ---------- */
const telling = () => 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('tell') === '1';
function news(j) {
  if (!document.hidden || demo || !telling()) return; const m = mate(j.mateId), what = { ok: 'is done', fail: 'could not finish a task', ask: 'needs your okay', question: 'has a question' }[j.state]; if (!m || !what || j.result === 'You stopped this task.') return;
  const n = new Notification(`${m.name} ${what}`, { body: (j.state === 'ask' ? j.asks[0]?.title ?? '' : j.result || j.text).slice(0, 180), tag: j.id }); n.onclick = () => { window.focus(); n.close(); };
}
function draw() { ui.page === 'team' ? drawTeam() : ui.page === 'docs' ? drawDocs() : drawCall(); }
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.id !== 'say' || !!$('.new');
function tell(m) {
  if (m.type === 'state') {
    const first = !S.team.length, was = S.speech.live; Object.assign(S, m); ui.offline = false; if (!demo && !m.inCall && ui.inCall && Date.now() - ui.since > 6000) leave(); if (first) ui.main = m.team[0].id;
    if (was === false && m.speech.live && ui.inCall) toast('The voices are ready. Switch the microphone on.');
    if (!S.settings.onboarded && S.speech.live && S.claude.signedIn && S.settings.me) act('settings', { onboarded: true });
    const i = $('#say'), t = i?.value, f = document.activeElement === i; if (ui.page === 'call') { if ($('#tasks') && typing()) drawTasks(); else draw(); } else if (!typing()) draw(); if (t && $('#say')) $('#say').value = t; if (f) $('#say')?.focus();
  } else if (m.type === 'team') {
    const keep = ui.page === 'team' && typing(); if (keep) { const now = mate(ui.edit), n = m.team.find(x => x.id === ui.edit); if (now && n) { Object.assign(now, { routines: n.routines }); S.team = m.team.map(x => x.id === ui.edit ? now : x); } else S.team = m.team; } else { S.team = m.team; if (ui.page === 'call' && $('#say') === document.activeElement) { const v = $('#say').value; draw(); $('#say').value = v; $('#say').focus(); } else draw(); } if (ui.page === 'call') drawTasks();
  } else if (m.type === 'job') {
    const i = S.jobs.findIndex(j => j.id === m.job.id), was = S.jobs[i]?.state; if (i < 0) S.jobs.push(m.job); else S.jobs[i] = m.job; if (m.job.state === 'ok' && was !== 'ok') { seats.get(m.job.mateId)?.char.cheer(); ui.open.add(m.job.id); } if (was !== m.job.state) news(m.job); drawTasks(); moods();
  } else if (m.type === 'docs') {
    S.docs = m.docs; drawTasks(); if (ui.page !== 'docs' || ui.editing) return; const d = S.docs.find(x => x.name === ui.doc?.name); if (!ui.doc || (d && d.at !== ui.doc.at && !ui.doc.closed)) openDoc(d?.name); else if (!typing()) draw();
  } else if (m.type === 'gone') { S.jobs = S.jobs.filter(j => j.id !== m.id); drawTasks(); } else if (m.type === 'loading') { S.speech.loading = m; drawTasks(); }
  else if (m.type === 'think') { ui.doing = ''; focus(m.mate); ui.picked = null; const s = seats.get(m.mate); for (const x of seats.values()) x.thinking = false; if (s) s.thinking = true; clearTimeout(ui.dots); ui.dots = setTimeout(() => s?.thinking && !player.now && bubble('…', 'keep'), 350); moods(); }
  else if (m.type === 'say') { for (const x of seats.values()) x.thinking = false; moods(); player.add(m); }
  else if (m.type === 'end') { const s = seats.get(m.mate); if (s) s.thinking = false; if (cap?.classList.contains('dots')) bubble(''); moods(); ui.doing = ''; player.end(m.turn); }
  else if (m.type === 'hush') { player.hush(); bubble(''); } else if (m.type === 'heard') { heardCap?.remove(); heardCap = h('div.cap.me', {}, m.text); seats.get(ui.main)?.el.append(heardCap); const mine = heardCap; setTimeout(() => mine.remove(), 5000); }
  else if (m.type === 'speaking') { ui.hearing = m.on; if (m.duck) player.duck(true); moods(); }
  else if (m.type === 'hold') player.hold(m.on);
  else if (m.type === 'doing') { if (m.mate === ui.main) { ui.doing = m.text; if (!player.now) bubble('…', 'keep'); } }
  else if (m.type === 'trouble') toast(m.text); else if (m.type === 'chips') { S.chips = m.chips; chips(); } else if (m.type === 'moved') { leave(); toast('The call moved to another window.'); } else if (m.type === 'offline') { if (!ui.offline) { ui.offline = true; if (ui.inCall) leave(); else if (S.team.length) draw(); } }
}
const net = demo ? await (await import('./demo.js')).demo(tell) : live(tell);
