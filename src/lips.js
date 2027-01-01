// Mouth for each sound: how far open (0 to 1), and round (-1) to wide (+1).
const MOUTH = {};
for (const [sounds, shape] of Object.entries({
  mbp: [0, 0], fv: [.1, .15], w: [.2, -1], 'uʊ': [.3, -.9], 'oɔOQ': [.62, -.65], Y: [.6, -.5], 'ɹrɾ': [.25, -.4], 'ʃʒʧʤ': [.24, -.5],
  'ɑaɒ': [1, 0], I: [.9, .15], W: [.85, -.25], 'æ': [.85, .4], 'ʌɐ': [.6, 0], 'əᵊ': [.38, 0], 'ɜɚ': [.4, -.35], 'ɛe': [.6, .45], A: [.55, .55],
  'ɪᵻ': [.36, .5], ij: [.28, .9], 'szθð': [.14, .4], tdn: [.2, .2], l: [.34, .1], 'kɡŋ': [.3, .05], h: [.4, 0],
})) for (const c of sounds) MOUTH[c] = shape;

/** [time, open, wide] points for one clip. `sounds` = [symbol, seconds] in order. */
export function lips(sounds, offset = 0) {
  const out = [[0, 0, 0]];
  let t = -offset;
  for (const [s, d] of sounds) {
    const m = MOUTH[s], a = Math.max(0, t), b = Math.max(0, t + d);
    t += d;
    if (b === 0) continue;
    if (m) {
      if (m[0] === 0 && d > .03) out.push([a + (b - a) * .25, 0, m[1]], [a + (b - a) * .8, 0, m[1]]);
      else out.push([(a + b) / 2, ...m]);
    } else if ('.,!?;:… '.includes(s) && d > .06) out.push([Math.min(b, a + .05), 0, 0], [b, 0, 0]);
  }
  out.push([Math.max(0, t) + .02, 0, 0]);
  return out.map(p => p.map(x => Math.round(x * 1000) / 1000));
}
