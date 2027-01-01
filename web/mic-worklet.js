// Turns the microphone into 16 kHz mono and sends small pieces.
class Mic extends AudioWorkletProcessor {
  out = new Int16Array(640); n = 0; pos = 0; sum = 0; count = 0; loud = 0;
  process([[x]]) {
    if (!x) return true;
    const step = sampleRate / 16000;
    for (let i = 0; i < x.length; i++) {
      this.sum += x[i]; this.count++; this.pos++; this.loud = Math.max(this.loud, Math.abs(x[i]));
      if (this.pos >= step) { this.pos -= step; this.out[this.n++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767; this.sum = this.count = 0; if (this.n === 640) { const b = this.out; this.port.postMessage({ pcm: b.buffer, loud: this.loud }, [b.buffer]); this.out = new Int16Array(640); this.n = 0; this.loud = 0; } }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
