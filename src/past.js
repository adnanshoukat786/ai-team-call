/** Remembers the last seconds of sound, so that a sentence can start a little before the voice was noticed. */
export class Past {
  constructor(size) { this.ring = new Float32Array(size); this.clear(); }
  clear() { this.n = 0; this.used = 0; }
  add(x) { for (let i = 0; i < x.length; i++) this.ring[(this.n + i) % this.ring.length] = x[i]; this.n += x.length; }
  /** Puts up to `extra` earlier samples in front of `found`, which began at `start`. Never repeats the sentence before. */
  lead(start, found, extra) {
    const from = Math.max(0, this.used, this.n - this.ring.length, start - extra), k = Math.max(0, start - from), out = new Float32Array(k + found.length);
    for (let i = 0; i < k; i++) out[i] = this.ring[(from + i) % this.ring.length];
    out.set(found, k); this.used = start + found.length; return out;
  }
}
