// Runs the Kokoro voice model away from the main thread.
import { parentPort, workerData } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import ort from 'onnxruntime-node';
import { phonemes } from './phonemes.js';
import { lips } from './lips.js';

const RATE = 24000, HOP = 600;
const ids = JSON.parse(readFileSync(new URL('../data/sounds.json', import.meta.url)));

/** Reads the voices file, a zip of NumPy arrays. Returns name -> Float32Array (510 x 256). */
function readVoices(path) {
  const b = readFileSync(path), out = {};
  let end = b.length - 22; while (b.readUInt32LE(end) !== 0x06054b50) end--;
  let p = b.readUInt32LE(end + 16);
  for (let n = b.readUInt16LE(end + 10); n--;) {
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42);
    const name = b.toString('utf8', p + 46, p + 46 + nl).replace('.npy', '');
    const start = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    let raw = b.subarray(start, start + size); if (how) raw = inflateRawSync(raw);
    const data = raw.subarray(10 + raw.readUInt16LE(8));
    out[name] = new Float32Array(Uint8Array.from(data).buffer);
    p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
const voices = readVoices(workerData.voices);
const model = await ort.InferenceSession.create(workerData.model, { intraOpNumThreads: workerData.threads });

function wav(a) {
  const b = Buffer.alloc(44 + a.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
  for (let i = 0; i < a.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a[i])) * 32767), 44 + i * 2);
  return b;
}
async function make({ text, voice, speed = 1 }) {
  const sounds = [...phonemes(text, voice[0] === 'b' ? 'gb' : 'us')].filter(c => c in ids).slice(0, 508), n = sounds.length;
  if (!n) return null;
  const style = voices[voice] ?? voices.af_heart;
  const r = await model.run({
    tokens: new ort.Tensor('int64', BigInt64Array.from([0, ...sounds.map(c => ids[c]), 0], BigInt), [1, n + 2]),
    style: new ort.Tensor('float32', style.slice(n * 256, n * 256 + 256), [1, 256]),
    speed: new ort.Tensor('float32', [speed], [1]),
  });
  const a = r.audio.data, d = Array.from(r.duration.data, Number);
  let from = 0; while (from < a.length && Math.abs(a[from]) < .012) from++;       // no silence before the first word
  from = Math.max(0, from - RATE * .03 | 0);
  let to = a.length; while (to > from && Math.abs(a[to - 1]) < .008) to--;
  to = Math.min(a.length, to + RATE * .2 | 0);
  let top = 0, sum = 0; for (let i = from; i < to; i++) { top = Math.max(top, Math.abs(a[i])); sum += a[i] * a[i]; }                 // all voices equally loud
  const g = Math.min(.95 / (top || 1), .14 / (Math.sqrt(sum / (to - from)) || 1), 4); for (let i = from; i < to; i++) a[i] *= g;
  return { wav: wav(a.subarray(from, to)), lips: lips([['', d[0] * HOP / RATE], ...sounds.map((s, i) => [s, d[i + 1] * HOP / RATE])], from / RATE), seconds: (to - from) / RATE };
}
let chain = Promise.resolve();
parentPort.on('message', m => { chain = chain.then(() => make(m)).then(r => parentPort.postMessage({ id: m.id, r }), e => parentPort.postMessage({ id: m.id, error: e.message })); });
parentPort.postMessage({ ready: true });
