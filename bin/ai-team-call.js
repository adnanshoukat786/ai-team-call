#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2), val = n => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
if (args.includes('--help') || args.includes('-h')) {
  console.log('AI Team Call: a voice call with your own AI team.\n\n  npx ai-team-call [--port 4321] [--no-open]\n\nYour team, tasks and models are saved in ~/.ai-team-call');
  process.exit();
}
if (args.includes('--version')) { console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version); process.exit(); }
if (Number(process.versions.node.split('.')[0]) < 20) { console.error(`AI Team Call needs Node.js 20 or newer. You have ${process.versions.node}. Get it from https://nodejs.org`); process.exit(1); }

const { start } = await import('../src/server.js');
const port = Number(val('--port') ?? process.env.PORT ?? 4321);
try {
  const app = await start({ port }), url = `http://localhost:${app.port}`;
  console.log(`\n  AI Team Call is running: ${url}\n  Press Ctrl+C to stop.\n`);
  if (!args.includes('--no-open')) { const [c, a] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', url]] : ['xdg-open', [url]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, async () => { await app.stop(); process.exit(0); });
} catch (e) {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Is AI Team Call already open at http://localhost:${port}? You can also use: npx ai-team-call --port ${port + 1}` : e.message);
  process.exit(1);
}
