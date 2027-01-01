// Team, settings and tasks: plain JSON files in one folder.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { at, folder } from './paths.js';
import { VOICES } from './speech.js';
import { nextRun } from './schedule.js';
import { TEMPLATES } from '../web/templates.js';

const read = (name, or) => { try { return JSON.parse(readFileSync(at(name), 'utf8')); } catch (e) { if (existsSync(at(name))) { renameSync(at(name), at(name + '.broken')); console.error(`${name} could not be read. It was kept as ${name}.broken.`); } return or; } };
function write(name, data) { folder(); const f = at(name); writeFileSync(f + '.tmp', JSON.stringify(data, null, 1), { mode: 0o600 }); renameSync(f + '.tmp', f); }
export const newId = () => randomBytes(5).toString('hex');

const text = (v, max, or = '') => typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : or;
const one = (v, list, or) => list.includes(v) ? v : or;
const COLOR = /^#[0-9a-f]{6}$/i, TIME = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d\d-\d\d$/;
export const SHAPES = ['round', 'square', 'pill', 'star', 'drop', 'cloud'], TOPS = ['none', 'antenna', 'ears', 'curls', 'leaf', 'horns'], EYES = ['round', 'glasses', 'sleepy', 'wide'];

function cleanWhen(w = {}) {
  if (w.kind === 'hours') { const time = TIME.test(w.time) ? w.time : '09:00', until = TIME.test(w.until) && w.until >= time ? w.until : '23:59'; return { kind: 'hours', every: one(w.every, [30, 60, 120, 240], 60), time, until, weekend: w.weekend === true }; }
  const kind = one(w.kind, ['once', 'daily', 'weekdays', 'weekly'], 'daily'), time = TIME.test(w.time) ? w.time : '09:00';
  return { kind, time, ...(kind === 'once' ? { date: DATE.test(w.date) ? w.date : new Date().toLocaleDateString('sv') } : {}), ...(kind === 'weekly' ? { day: Number.isInteger(w.day) && w.day >= 0 && w.day < 7 ? w.day : 1 } : {}) };
}
function cleanRoutine(r, old) {
  const when = cleanWhen(r.when), on = r.on !== false, same = old && old.on === on && JSON.stringify(old.when) === JSON.stringify(when);
  return { id: typeof r.id === 'string' && /^[\w-]{1,20}$/.test(r.id) ? r.id : newId(), text: text(r.text, 2000), when, on, next: same ? old.next : on ? nextRun(when) : null, ...(old?.last && old.text === text(r.text, 2000) ? { last: old.last } : {}) };
}
/** Checks everything that comes from the page or from a shared file. */
export function cleanMate(m, old) {
  const can = m.can ?? {}, look = m.look ?? {};
  return {
    id: old?.id ?? newId(), name: text(m.name, 24).replace(/[^\p{L}\p{N} .'-]/gu, '') || 'Sam', role: text(m.role, 40) || 'Helper', job: text(m.job, 4000),
    voice: m.voice in VOICES ? m.voice : 'af_heart',
    look: { color: COLOR.test(look.color) ? look.color : '#ff6a3d', shape: one(look.shape, SHAPES, 'round'), top: one(look.top, TOPS, 'none'), eyes: one(look.eyes, EYES, 'round') },
    can: {
      web: can.web === true, files: can.files === true, terminal: can.terminal === true, browser: can.browser === true,
      apps: (Array.isArray(can.apps) ? can.apps : []).map(a => text(a, 80)).filter(Boolean).slice(0, 40),
      folders: (Array.isArray(can.folders) ? can.folders : []).map(f => text(f, 500)).filter(Boolean).slice(0, 20),
    },
    ask: one(m.ask, ['normal', 'careful'], 'normal'),
    routines: (Array.isArray(m.routines) ? m.routines : []).slice(0, 50).map(r => cleanRoutine(r, old?.routines.find(o => o.id === r.id))).filter(r => r.text),
    notes: text(m.notes, 8000, old?.notes ?? ''),
  };
}
/** A teammate from someone else arrives without any rights, and its tasks are switched off. */
export function importMate(m) {
  const c = cleanMate({ ...m, can: {}, notes: '', ask: 'careful' });
  c.routines = c.routines.map(r => ({ ...r, id: newId(), on: false, next: null }));
  return c;
}
/** What is shared: never folders, apps, notes or other private things. */
export const exportMate = ({ name, role, job, voice, look, routines }) => ({ format: 'ai-team-call/teammate@1', name, role, job, voice, look, routines: routines.map(({ text, when }) => ({ text, when })) });

const DEFAULTS = { me: '', about: '', hearing: 'parakeet', check: true, recap: true, bargeIn: true, appsAsked: false, voiceModel: 'sonnet', workModel: 'opus', onboarded: false };
export class Store {
  constructor() {
    this.settings = { ...DEFAULTS, ...read('settings.json', {}) };
    this.team = read('team.json', null);
    if (!this.team) { this.team = TEMPLATES.slice(0, 4).map(t => cleanMate(t)); this.saveTeam(); }   // keep the ids, saved tasks point to them
    this.jobs = read('tasks.json', []);
    this.talk = read('talk.json', []).slice(-60);
    for (const j of this.jobs) {                                                  // cut off work never starts again by itself
      j.asks = [];
      if (['wait', 'work', 'ask', 'question'].includes(j.state)) Object.assign(j, { state: 'fail', result: 'Stopped when the app was closed. It may be partly done.' });
    }
  }
  saveTalk() { clearTimeout(this.later); this.later = setTimeout(() => write('talk.json', this.talk.slice(-60)), 400); }
  saveTeam() { write('team.json', this.team); }
  saveJobs() { this.jobs = this.jobs.slice(-300); write('tasks.json', this.jobs); }
  setSettings(s) {
    const n = this.settings;
    if ('me' in s) n.me = text(s.me, 40); if ('about' in s) n.about = text(s.about, 4000);
    n.hearing = one(s.hearing, ['parakeet', 'moonshine'], n.hearing);
    for (const k of ['voiceModel', 'workModel']) n[k] = one(s[k], ['haiku', 'sonnet', 'opus'], n[k]);
    for (const k of ['check', 'recap', 'bargeIn', 'onboarded', 'appsAsked']) if (typeof s[k] === 'boolean') n[k] = s[k];
    write('settings.json', n);
  }
  mate(id) { return this.team.find(m => m.id === id); }
  putMate(m) {
    const i = this.team.findIndex(x => x.id === m.id), c = cleanMate(m, this.team[i]);
    if (i < 0) { if (this.team.length >= 24) throw new Error('A team can have up to 24 teammates.'); this.team.push(c); } else this.team[i] = c;
    this.saveTeam(); return c;
  }
  addMate(c) { if (this.team.length >= 24) throw new Error('A team can have up to 24 teammates.'); this.team.push(c); this.saveTeam(); return c; }
  dropMate(id) { if (this.team.length < 2) throw new Error('Keep at least one teammate.'); this.team = this.team.filter(m => m.id !== id); this.saveTeam(); }
  note(id, line) { const m = this.mate(id); if (m) { m.notes = (m.notes ? m.notes + '\n' : '') + '- ' + text(line, 300); m.notes = m.notes.slice(-8000); this.saveTeam(); } }
}
