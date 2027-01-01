// Decides about every step of a teammate at work: go ahead, ask the person, or not allowed at all.
// The rule: looking is free, changing is careful, and sending, deleting, paying and commands always wait for a click.
import { realpathSync, existsSync } from 'node:fs';
import { resolve, dirname, basename, join, sep } from 'node:path';
import { homedir } from 'node:os';
import { at } from './paths.js';

export const appTool = name => 'mcp__' + name.replace(/[^a-zA-Z0-9_-]/g, '_') + '__';
const RISKY = /^(un)?(send|reply|forward|delete|trash|remove|archive|publish|post|submit|schedule|share|invite|refund|pay|charge|transfer|buy|order|book|execute|run|eval|script|upload|confirm|accept|approve|respond|create|update|write|edit|set|add|move|rename|cancel|close|merge|label|mark|modify|apply|draft)$/i;
const LOOKS = /^(get|list|search|read|find|query|fetch|view|lookup|describe|status|stats|check|preview)$/i;
// Tools that only read, although their name does not say so or sounds risky. Whole names only, so nothing else slips through.
const READS = new Set(['execute-read', 'multi-execute-read', 'guide', 'graphql_schema', 'store_info', 'suggest_time', 'get_draft']);
const parts = t => t.replace(/([a-z\d])([A-Z])/g, '$1_$2').split(/[_\W]+/);
const SECRET = /(^|[\\/])(\.env[^\\/]*|\.ssh|\.aws|\.gnupg|\.netrc|\.npmrc|credentials?|secrets?|id_[rd]sa[^\\/]*|[^\\/]*\.(pem|key|p12|keychain[^\\/]*))([\\/]|$)/i;
const GUARDED = /(^|[\\/])(\.(git|claude|config|vscode|zsh\w*|bash\w*|profile|mcp\.json|ai-team-call)|LaunchAgents|CLAUDE\.md)([\\/]|$)/i;
const BROWSE = new Set(['tabs_close_mcp', 'get_page_text', 'read_page', 'find', 'tabs_context_mcp', 'tabs_create_mcp']);
const PLAIN = new Set(['ls', 'pwd', 'wc', 'date', 'whoami', 'du', 'df']);

/** The real place of a path, also if the file does not exist yet, so a link cannot lead out of a folder. */
export function real(p) {
  let a = resolve(p.replace(/^~(?=$|[\\/])/, homedir())), tail = '';
  while (!existsSync(a) && dirname(a) !== a) { tail = tail ? join(basename(a), tail) : basename(a); a = dirname(a); }
  try { a = realpathSync(a); } catch { /* keep it */ }
  return tail ? join(a, tail) : a;
}
const inside = (p, dirs) => { const r = real(p); return dirs.some(d => { const x = real(d); return r === x || r.startsWith(x.endsWith(sep) ? x : x + sep); }); };
const longAddress = u => { try { const x = new URL(u); return !/^https?:$/.test(x.protocol) || x.search.length > 120 || x.href.length > 300 || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/.test(x.hostname) || !!x.username; } catch { return true; } };

/**
 * @returns {{ do: 'go'|'ask'|'no', why?: string, change?: boolean }}
 * `change` marks a step that changes something, so the result gets a second look.
 */
export function judge(tool, input = {}, mate, home) {
  const can = mate.can, desks = [home, at('shared')], places = [...desks, ...can.folders];      // its own desk and the shared documents
  const go = { do: 'go' }, ask = { do: 'ask', change: true }, no = why => ({ do: 'no', why });
  if (['ToolSearch', 'TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList'].includes(tool)) return go;

  if (['Read', 'Grep', 'Glob'].includes(tool)) {
    const p = String(input.file_path ?? input.path ?? home);
    if (SECRET.test(p) || SECRET.test(real(p))) return no('Files with passwords and keys stay closed.');
    return inside(p, places) ? go : ask;
  }
  if (['Write', 'Edit', 'NotebookEdit'].includes(tool)) {
    const p = String(input.file_path ?? input.notebook_path ?? '');
    if (!p || SECRET.test(p) || SECRET.test(real(p))) return no('Files with passwords and keys stay closed.');
    const desk = desks.find(d => inside(p, [d])); if (desk && !GUARDED.test(real(p).slice(real(desk).length))) return mate.ask === 'careful' && desk !== home ? ask : { do: 'go', change: true };      // careful ones ask before they change a shared document
    if (!can.files) return no(`${mate.name} may not change files. You can allow it in the team settings.`);
    if (!inside(p, can.folders) || mate.ask === 'careful' || GUARDED.test(real(p))) return ask;
    return { do: 'go', change: true };
  }
  if (tool === 'WebSearch') return can.web ? go : no(`${mate.name} may not use the web.`);
  if (tool === 'WebFetch') return !can.web ? no(`${mate.name} may not use the web.`) : longAddress(String(input.url ?? '')) ? ask : go;
  if (tool === 'Bash') {
    if (!can.terminal) return no(`${mate.name} may not run commands.`);
    const c = String(input.command ?? '').trim();
    return /^[\w ./~-]+$/.test(c) && PLAIN.has(c.split(/\s+/)[0]) && !SECRET.test(c) && mate.ask !== 'careful' ? go : ask;
  }
  if (tool.startsWith('mcp__claude-in-chrome__')) {
    if (!can.browser) return no(`${mate.name} may not use the browser.`);
    const t = tool.split('__')[2];
    if (BROWSE.has(t) || (t === 'computer' && ['screenshot', 'scroll', 'zoom', 'wait'].includes(input.action))) return go;
    if (t === 'navigate' && mate.ask !== 'careful' && !longAddress(String(input.url ?? ''))) return go;
    return ask;
  }
  if (tool.startsWith('mcp__')) {
    const app = can.apps.find(a => tool.startsWith(appTool(a)));
    if (!app) return no(`${mate.name} may not use this app. You can allow it in the team settings.`);
    const t = tool.slice(appTool(app).length);
    return READS.has(t) || parts(t).some(x => LOOKS.test(x)) && !parts(t).some(x => RISKY.test(x)) ? go : ask;
  }
  return no('This tool is not part of AI Team Call.');
}

const TITLES = { Bash: 'Run this command', Write: 'Write this file', Edit: 'Change this file', NotebookEdit: 'Change this file', WebFetch: 'Open this page', Read: 'Read this file', Grep: 'Search here', Glob: 'Look in this folder',
  navigate: 'Open this page', computer: 'Click or type in the browser', form_input: 'Fill in this field', javascript_tool: 'Run a script on this page' };
/** What the person sees before they click. Nothing is hidden or shortened without saying so. */
export function explain(tool, input = {}) {
  const t = tool.split('__').pop(), app = tool.startsWith('mcp__') && !tool.includes('chrome') ? tool.split('__')[1].replace(/^claude_ai_/, '').replace(/_/g, ' ') : '';
  const title = (TITLES[t] ?? t.replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase())) + (app ? ` in ${app}` : '') + '?';
  const fields = Object.entries(input).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => {
    const s = typeof v === 'string' ? v : JSON.stringify(v, null, 1);
    return [k.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(), s.length > 20_000 ? s.slice(0, 20_000) + `\n… and ${s.length - 20_000} more characters` : s];
  });
  return { title, fields };
}
