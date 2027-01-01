// Records the demo with the same voices as the app. Needs the loaded models and ffmpeg.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Speech, VOICES } from '../src/speech.js';
import { LINES, SAMPLE } from '../web/demo-script.js';

const dir = new URL('../web/demo/', import.meta.url), speech = new Speech(), clips = {}; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
if (!await speech.start('parakeet')) throw new Error('Load the voices in the app first.');
const cut = t => t.match(/[^.!?]+[.!?]+/g).map(s => s.trim());
for (const [key, [voice, text]] of [...Object.entries(LINES), ...Object.keys(VOICES).map(v => ['sample_' + v, [v, SAMPLE]])]) {
  const pcm = [], lips = []; let t = 0;                                             // sentence by sentence, like in a real call
  for (const s of cut(text)) { const c = await speech.say(s, voice); pcm.push(c.wav.subarray(44), Buffer.alloc(24000 * .1 * 2)); lips.push(...c.lips.map(([a, b, w]) => [Math.round((a + t) * 1000) / 1000, b, w])); t += c.seconds + .1; }
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', '-write_xing', '1', new URL(key + '.mp3', dir).pathname], { input: Buffer.concat(pcm) });
  clips[key] = lips; console.log(key, t.toFixed(1) + ' s');
}
writeFileSync(new URL('clips.json', dir), JSON.stringify(clips)); await speech.stop();
