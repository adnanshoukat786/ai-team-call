// Plays the voices in order, moves the mouth with them, and listens to the microphone.
let ctx;
export const sound = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export function mouth(lips, t) {
  let i = 1; while (i < lips.length && lips[i][0] < t) i++;
  const a = lips[i - 1], b = lips[i]; if (!b) return [0, 0];
  const k = Math.max(0, Math.min(1, (t - a[0]) / Math.max(.001, b[0] - a[0]))), s = k * k * (3 - 2 * k); return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
}
const babble = t => [Math.max(0, Math.sin(t * 17) * .45 + Math.sin(t * 7.3) * .3), Math.sin(t * 5) * .4];

export class Player {
  queue = []; now = null; ended = null; run = 0;
  /** on: { start(clip), stop(clip), done(turn) } */
  constructor(on) { this.on = on; }
  add(clip) { const c = sound(); clip.ready = clip.audio ? c.decodeAudioData(typeof clip.audio === 'string' ? bytes(clip.audio) : clip.audio.slice(0)).catch(() => null) : Promise.resolve(null); this.queue.push(clip); this.next(); }
  end(turn) { this.ended = turn; this.next(); }
  duck(on) { this.gain?.gain.setTargetAtTime(on ? .25 : 1, ctx.currentTime, .03); }
  async next() {
    if (this.now) return;
    const clip = this.queue.shift(); if (!clip) { if (this.ended != null) { const t = this.ended; this.ended = null; this.on.done(t); } return; }
    this.now = clip; const run = ++this.run, buf = await clip.ready; if (run !== this.run) return;
    const over = () => { if (run !== this.run) return; this.now = null; this.on.stop(clip); this.next(); };
    if (buf) {
      const src = clip.src = ctx.createBufferSource(); this.gain = ctx.createGain(); src.buffer = buf; src.connect(this.gain).connect(ctx.destination); src.onended = over; src.start();
      const t0 = ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0); clip.mouth = () => mouth(clip.lips, ctx.currentTime - t0 + .03);
    } else { const t0 = performance.now(), s = Math.max(1.3, clip.text.split(' ').length * .34); clip.mouth = () => babble((performance.now() - t0) / 1000); setTimeout(over, s * 1000); }
    this.on.start(clip);
  }
  /** Stops in the middle of a word and can go on from there. */
  hold(on) { if (!ctx) return; on ? ctx.suspend() : ctx.resume(); if (!on) this.duck(false); }
  hush() { this.hold(false); this.queue = []; this.ended = null; this.run++; const c = this.now; this.now = null; if (c) { try { c.src?.stop(); } catch { /* not started yet */ } this.on.stop(c); } }
}
export class Mic {
  on = false;
  constructor(send, level) { this.send = send; this.level = level; }
  async start() {
    this.stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const c = this.ctx ??= new AudioContext(); await c.resume();
    if (!this.node) { await c.audioWorklet.addModule('mic-worklet.js'); this.node = new AudioWorkletNode(c, 'mic', { numberOfOutputs: 0 }); this.src = c.createMediaStreamSource(this.stream); this.src.connect(this.node); this.node.port.onmessage = ({ data }) => { if (this.on) { this.send(data.pcm); this.level(data.loud); } }; }
    this.on = true;
  }
  mute() { this.on = false; this.level(0); }
  stop() { this.mute(); this.src?.disconnect(); this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close(); this.ctx = this.stream = this.node = null; }
}
