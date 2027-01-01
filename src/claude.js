// Talks to the Claude Code that is installed on this computer. The person signs in there, never here.
import { spawn, execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { EventEmitter } from 'node:events';

const BIN = process.env.AI_TEAM_CALL_CLAUDE || 'claude', WIN = process.platform === 'win32';
// No settings files are loaded, so a rule like "always allow" from another project cannot skip the question to the person.
export const QUIET = ['--setting-sources', ''];

const env = { ...process.env }; for (const k of Object.keys(env)) if (/^CLAUDECODE$|^CLAUDE_CODE_(ENTRYPOINT|SESSION|SSE)/.test(k)) delete env[k];
// Files with passwords and keys are closed for every teammate, also inside a folder they may use.
export const LOCKED = ['--disallowedTools', ...['**/.env*', '**/.ssh/**', '**/.aws/**', '**/.gnupg/**', '**/.netrc', '**/.npmrc', '**/*.pem', '**/*.key', '**/*.p12', '**/id_rsa*', '**/id_ed25519*', '**/credentials*', '**/secrets/**'].flatMap(p => [`Read(//${p})`, `Edit(//${p})`])];

const run = (args, timeout = 30_000) => new Promise(ok => execFile(BIN, args, { timeout, env, shell: WIN, maxBuffer: 1 << 24 }, (e, out) => ok({ failed: !!e, missing: e?.code === 'ENOENT', out: String(out ?? '') })));
export async function status() {
  const r = await run(['auth', 'status']);
  if (r.missing) return { installed: false, signedIn: false };
  try { const s = JSON.parse(r.out); return { installed: true, signedIn: s.loggedIn === true || !!process.env.ANTHROPIC_API_KEY, how: process.env.ANTHROPIC_API_KEY ? 'API key' : s.subscriptionType ? `${s.subscriptionType} plan` : s.authMethod }; }
  catch { return { installed: true, signedIn: !r.failed }; }
}
/** Names of the apps that are connected to Claude Code, for example "claude.ai Gmail". */
export async function apps() {
  const r = await run(['mcp', 'list'], 45_000);
  return r.out.split('\n').map(l => /^(.+?): .+ - (.+)$/.exec(l.trim())).filter(Boolean).map(([, name, s]) => ({ name, ok: /connected/i.test(s) && !/not|fail/i.test(s) })).filter(a => !/claude-in-chrome/.test(a.name));
}

/** One Claude process that stays open and speaks JSON lines. Events: `line`, `end`. */
export class Session extends EventEmitter {
  constructor(args, cwd) {
    super();
    this.p = spawn(BIN, ['-p', ...QUIET, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', ...args], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], shell: false, windowsHide: true });
    this.err = ''; this.open = true; this.n = 0;
    this.p.stderr.on('data', d => { this.err = (this.err + d).slice(-2000); });
    this.p.stdin.on('error', () => {});
    const over = () => { if (this.open) { this.open = false; this.emit('end'); } };
    this.p.on('error', e => { this.err = e.code === 'ENOENT' ? 'Claude Code is not installed.' : e.message; over(); });
    this.p.on('close', over);
    createInterface({ input: this.p.stdout }).on('line', l => { let d; try { d = JSON.parse(l); } catch { return; } this.emit('line', d); });
  }
  write(o) { if (this.open) this.p.stdin.write(JSON.stringify(o) + '\n'); }
  say(text) { this.write({ type: 'user', message: { role: 'user', content: text } }); }
  interrupt() { this.write({ type: 'control_request', request_id: `i${++this.n}`, request: { subtype: 'interrupt' } }); }
  answer(id, response) { this.write({ type: 'control_response', response: { subtype: 'success', request_id: id, response } }); }
  close() { if (this.open) { this.open = false; this.p.stdin.end(); this.p.kill(); } }
}
/** One question, one answer, no tools. */
export function once(prompt, system, model = 'sonnet') {
  return new Promise((ok, no) => {
    const s = new Session(['--safe-mode', '--strict-mcp-config', '--tools', '', '--model', model, '--effort', 'low', '--no-session-persistence', '--system-prompt', system]);
    const t = setTimeout(() => { s.close(); no(new Error('Claude took too long. Please try again.')); }, 60_000);
    s.on('line', d => { if (d.type === 'result') { clearTimeout(t); s.close(); d.is_error ? no(new Error(String(d.result))) : ok(String(d.result)); } });
    s.on('end', () => { clearTimeout(t); no(new Error(s.err || 'Claude stopped.')); });
    s.say(prompt);
  });
}
