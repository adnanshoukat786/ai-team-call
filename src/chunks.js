// Cuts Claude's answer into pieces that can be spoken at once, and takes out the lines meant for the app.
const WORD = 'DO|TASK|ANSWER|PASS|NOTE|STOP', LINE = new RegExp(`^(${WORD}):[ \\t]*(.*)$`), WORDS = WORD.split('|').map(w => w + ':');
const SHORT = /(?:\b(?:Mr|Mrs|Ms|Dr|St|No|vs|etc|approx|e\.g|i\.e|a\.m|p\.m)|^\d+|\b[A-Z])\.$/;
const plain = s => s.replace(/```[\s\S]*?```/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^\s*(?:[-*•]|#+)\s+/gm, '').replace(/[*_`#]{1,3}/g, '').replace(/\s+/g, ' ').trim();

export class Chunks {
  buf = ''; first = true;
  constructor(say, order) { this.say = say; this.order = order; }
  add(t) { this.buf += t; this.cut(false); }
  end() { this.cut(true); }
  out(s) { s = plain(s); if (/[\p{L}\p{N}]/u.test(s)) { this.first = false; this.say(s); } }
  cut(last) {
    for (;;) {
      this.buf = this.buf.replace(/^\s+/, '');
      if (!this.buf) return;
      if (WORDS.some(w => this.buf.startsWith(w) || (!last && w.startsWith(this.buf)))) {
        const n = this.buf.indexOf('\n'); if (n < 0 && !last) return;
        const m = LINE.exec(n < 0 ? this.buf : this.buf.slice(0, n)); this.buf = n < 0 ? '' : this.buf.slice(n + 1);
        if (m) this.order(m[1], m[2].trim());
        continue;
      }
      let cut = 0;
      for (const m of this.buf.matchAll(/[.!?…]+["'”’)]*(?=\s)|\n/g)) {
        const end = m.index + m[0].length, s = this.buf.slice(0, end);
        if (m[0] !== '\n' && SHORT.test(s)) continue;
        if (end < 14 && m[0] !== '\n' && !this.first) continue;
        cut = end; break;
      }
      // If the first sentence is long, it may start at a comma, so the answer begins sooner.
      if (!cut && this.first && this.buf.length > 90) { const m = /^.{34,}?[,;:](?=\s)/s.exec(this.buf); if (m) cut = m[0].length; }
      if (!cut && this.buf.length > 260) cut = this.buf.lastIndexOf(' ', 240);
      if (cut <= 0) { if (!last) return; cut = this.buf.length; }
      this.out(this.buf.slice(0, cut)); this.buf = this.buf.slice(cut);
    }
  }
}
