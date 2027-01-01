// The shared documents of the team: normal text files in one folder that everyone can read and add to.
import { readdirSync, statSync, lstatSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { folder } from './paths.js';
import { real } from './safety.js';

export const shared = () => folder('shared');
const TEXT = /\.(md|txt|csv)$/i, MAX = 400_000;
const fine = n => typeof n === 'string' && n.length < 121 && !/^[.\s]|[\\/\0-\x1f:*?"<>|]/.test(n);
/** The file behind a name. Only real files directly in the folder, no links and no other places. */
function file(name) {
  if (!fine(name)) throw new Error('This name is not possible. Please use letters, numbers and spaces.');
  const f = join(shared(), name); let s = null; try { s = lstatSync(f); } catch { /* new */ }
  if (s && !s.isFile()) throw new Error('This document cannot be opened.');
  return { f, s };
}
/** True if a reading step looks at the shared documents, however the path is written. Relative paths start at the desk. */
export function looksAtShared(tool, input = {}, home) {
  const p = String(input.file_path ?? input.path ?? ''), from = p.startsWith('~') ? p : resolve(home, p), dir = real(shared());
  return [from, ...(tool === 'Glob' ? [resolve(from, String(input.pattern ?? ''))] : [])].some(x => (real(x) + sep).startsWith(dir + sep));
}
export function list() {
  const d = shared();
  return readdirSync(d).filter(fine).flatMap(name => { try { const s = lstatSync(join(d, name)); return s.isFile() ? [{ name, at: s.mtimeMs, size: s.size, text: TEXT.test(name) && s.size <= MAX }] : []; } catch { return []; } }).sort((a, b) => b.at - a.at).slice(0, 300);
}
export function read(name) {
  const { f, s } = file(name); if (!s) throw new Error('This document is no longer there.');
  if (!TEXT.test(name) || s.size > MAX) throw new Error('This file can only be opened from the folder.');
  return { name, at: s.mtimeMs, text: readFileSync(f, 'utf8') };
}
/** Saves only if nobody changed the document since it was opened. `at` is the time from `read`, or 0 for a new one. */
export function save(name, text, at = 0) {
  if (typeof name === 'string' && !TEXT.test(name)) name = name.trim() + '.md';
  const { f, s } = file(name); text = String(text ?? ''); if (text.length > MAX) throw new Error('This document is too long.');
  if (s && !at) throw new Error('There is already a document with this name.');
  if (s && Math.abs(s.mtimeMs - at) > 1) throw new Error('Someone changed this document in the meantime. Copy your text and open it again.');
  writeFileSync(f + '.tmp', text, { mode: 0o600 }); renameSync(f + '.tmp', f);
  return { name, at: statSync(f).mtimeMs };
}
export function drop(name) { const { f, s } = file(name); if (s) unlinkSync(f); }
