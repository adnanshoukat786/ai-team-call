import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

/** Everything the app saves lives in one folder that you can open, back up or delete. */
export const HOME = process.env.AI_TEAM_CALL_HOME || join(homedir(), '.ai-team-call');
export const at = (...parts) => join(HOME, ...parts);
export function folder(...parts) { const d = at(...parts); mkdirSync(d, { recursive: true, mode: 0o700 }); return d; }
