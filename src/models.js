// Fetches the speech models once and checks what is there. Everything comes from public GitHub releases.
import { createWriteStream, existsSync, statSync, renameSync, rmSync, appendFileSync, readdirSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { at, folder } from './paths.js';

const KOKORO = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/';
const SHERPA = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/';
// Adds the length of every spoken sound as a second output of the voice model. The mouths move with it.
const TIMING = Buffer.from('Ok4KOgoWL2VuY29kZXIvQ2FzdF9vdXRwdXRfMBIIZHVyYXRpb24aDGR1cmF0aW9uX291dCIISWRlbnRpdHliEAoIZHVyYXRpb24SBAoCCAc=', 'base64');

export const HEARING = {
  parakeet: { label: 'Most accurate', size: 488_140_948, dir: 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8' },
  moonshine: { label: 'Smaller and faster', size: 250_807_309, dir: 'sherpa-onnx-moonshine-base-en-int8' },
};
const parts = hearing => [
  { file: 'kokoro-v1.0.onnx', url: KOKORO + 'kokoro-v1.0.onnx', size: 325_532_387, patch: true },
  { file: 'voices-v1.0.bin', url: KOKORO + 'voices-v1.0.bin', size: 28_214_398 },
  { file: 'silero_vad.onnx', url: SHERPA + 'silero_vad.onnx', size: 643_854 },
  { file: HEARING[hearing].dir, url: SHERPA + HEARING[hearing].dir + '.tar.bz2', size: HEARING[hearing].size, archive: true },
];
const there = p => existsSync(at('models', p.file, ...(p.archive ? ['tokens.txt'] : [])));
export const missing = hearing => parts(hearing).filter(p => !there(p));
export const ready = hearing => missing(hearing).length === 0;
export const toLoad = hearing => missing(hearing).reduce((n, p) => n + p.size, 0);

let running = null;
/** Downloads what is missing. Calls `tell({done,total})` a few times a second. Safe to call twice. */
export function fetchModels(hearing, tell = () => {}) {
  return running ??= load(hearing, tell).finally(() => { running = null; });
}
async function load(hearing, tell) {
  const dir = folder('models'), todo = missing(hearing), total = todo.reduce((n, p) => n + p.size, 0);
  let done = 0, last = 0;
  for (const f of readdirSync(dir)) if (f.endsWith('.part')) rmSync(at('models', f), { force: true });
  for (const p of todo) {
    const part = at('models', (p.archive ? p.file + '.tar.bz2' : p.file) + '.part');
    const res = await fetch(p.url);
    if (!res.ok) throw new Error(`The download of ${p.file} failed (${res.status}). Check your connection and try again.`);
    const body = Readable.fromWeb(res.body);
    body.on('data', c => { done += c.length; if (Date.now() - last > 300) { last = Date.now(); tell({ done, total }); } });
    await pipeline(body, createWriteStream(part));
    if (statSync(part).size !== p.size) throw new Error(`The download of ${p.file} is not complete. Please try again.`);
    if (p.archive) {
      await promisify(execFile)('tar', ['-xjf', part, '-C', dir]);
      rmSync(part);
    } else {
      if (p.patch) appendFileSync(part, TIMING);
      renameSync(part, at('models', p.file));
    }
  }
  tell({ done: total, total });
}
