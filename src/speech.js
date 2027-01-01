import { Worker } from 'node:worker_threads';
import { EventEmitter } from 'node:events';
import { availableParallelism } from 'node:os';
import { at } from './paths.js';
import { HEARING, ready } from './models.js';

export const VOICES = {
  af_heart: 'Warm, US', af_bella: 'Lively, US', af_nicole: 'Soft, US', af_sarah: 'Clear, US', am_fenrir: 'Deep, US', am_michael: 'Calm, US', am_puck: 'Upbeat, US',
  bf_emma: 'Friendly, UK', bf_isabella: 'Elegant, UK', bm_george: 'Classic, UK', bm_fable: 'Storyteller, UK',
};
const started = w => new Promise((ok, no) => { w.once('message', ok); w.once('error', no); });

/** Ears and voices. Events: `speaking` (true/false) and `text`. Until `live` is true the app works with typing and captions. */
export class Speech extends EventEmitter {
  live = false; cache = new Map(); waiting = new Map(); n = 0;
  async start(hearing) {
    if (this.live || !ready(hearing)) return this.live;
    const cores = availableParallelism(), threads = Math.max(2, Math.min(6, Math.ceil(cores / 2)));
    this.mouth = new Worker(new URL('./speak-worker.js', import.meta.url), { workerData: { model: at('models', 'kokoro-v1.0.onnx'), voices: at('models', 'voices-v1.0.bin'), threads } });
    this.ears = new Worker(new URL('./hear-worker.js', import.meta.url), { workerData: { kind: hearing, dir: at('models', HEARING[hearing].dir), vad: at('models', 'silero_vad.onnx'), threads } });
    try { await Promise.all([started(this.mouth), started(this.ears)]); } catch (e) { await this.stop(); throw e; }
    this.mouth.on('message', ({ id, r, error }) => { const w = this.waiting.get(id); this.waiting.delete(id); error ? w?.no(new Error(error)) : w?.ok(r); });
    this.ears.on('message', m => 'speaking' in m ? this.emit('speaking', m.speaking) : this.emit('text', m));
    for (const w of [this.mouth, this.ears]) w.on('error', e => { this.live = false; for (const x of this.waiting.values()) x.no(e); this.waiting.clear(); this.emit('broken', e); });
    return this.live = true;
  }
  /** Makes one clip: {wav, lips, seconds}. Short clips that are used again can be kept. */
  async say(text, voice, keep = false) {
    if (!this.live) return null;
    const key = voice + text; if (this.cache.has(key)) return this.cache.get(key);
    const r = await new Promise((ok, no) => { const id = ++this.n; this.waiting.set(id, { ok, no }); this.mouth.postMessage({ id, text, voice }); });
    if (r) r.wav = Buffer.from(r.wav);
    if (keep) this.cache.set(key, r);
    return r;
  }
  listen(pcm) { if (this.live) this.ears.postMessage({ pcm: new Uint8Array(pcm) }); }
  deafen() { if (this.live) this.ears.postMessage({ reset: true }); }
  async stop() { this.live = false; await Promise.all([this.mouth?.terminate(), this.ears?.terminate()]); }
}
