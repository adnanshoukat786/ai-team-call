// Turns English text into the sound symbols that the Kokoro voice model reads.
// Words come from the misaki dictionary (Apache-2.0). Endings, joined words and unknown words are worked out here.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const file = name => new URL(`../data/${name}`, import.meta.url);
const cache = {};
function dictionary(accent) {
  return cache[accent] ??= new Map(gunzipSync(readFileSync(file(`words-${accent}.txt.gz`))).toString().split('\n').map(l => l.split('\t')));
}

// ---- numbers, money, times ----
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
const ORDINAL = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
export function number(n) {
  n = Number(n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + number(n % 100) : '');
  for (const [size, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) {
    if (n >= size) return number(Math.floor(n / size)) + ' ' + name + (n % size ? ' ' + number(n % size) : '');
  }
}
function ordinal(n) {
  const w = number(n).split(' '), last = w.pop();
  return [...w, ORDINAL[last] ?? (last.endsWith('y') ? last.slice(0, -1) + 'ieth' : last + 'th')].join(' ');
}
function year(n) {
  n = Number(n);
  if (n >= 2000 && n < 2010) return number(n);
  const a = Math.floor(n / 100), b = n % 100;
  return number(a) + ' ' + (b === 0 ? 'hundred' : b < 10 ? 'oh ' + number(b) : number(b));
}
const digits = s => [...s].map(d => ONES[d]).join(' ');
const decimal = s => { const [a, b] = s.replace(/,/g, '').split('.'); return (a.length > 12 ? digits(a) : number(a)) + (b ? ' point ' + digits(b) : ''); };
const SHORT = { 'mr': 'mister', 'mrs': 'missus', 'dr': 'doctor', 'vs': 'versus', 'etc': 'et cetera', 'approx': 'approximately' };
const MONEY = { '$': ['dollar', 'cent'], '€': ['euro', 'cent'], '£': ['pound', 'penny'] };

/** Text as it should be read aloud: no symbols, no digits. */
export function readable(text) {
  return text
    .replace(/https?:\/\/(?:www\.)?([^\s/]+)\S*/gi, '$1')
    .replace(/([\w.+-]+)@([\w-]+(?:\.[\w-]+)+)/g, '$1 at $2')
    .replace(/(?<=[a-z\d])\.(?=(com|org|net|io|ai|de|dev|co|uk|eu)\b)/gi, ' dot ')
    .replace(/\be\.g\.,?/gi, 'for example').replace(/\bi\.e\.,?/gi, 'that is')
    .replace(/\b(mr|mrs|dr|vs|etc|approx)\./gi, (_, w) => SHORT[w.toLowerCase()])
    .replace(/([\d.,]*\d)\s?€/g, '€$1')
    .replace(/([$€£])\s?(\d[\d,]*)(?:\.(\d\d))?(?:\s?(k|thousand|million|billion))?\b/gi, (_, s, a, c, big) => {
      const n = a.replace(/,/g, ''), [one, small] = MONEY[s];
      if (big) return `${number(n)}${c ? ' point ' + digits(c.replace(/0$/, '')) : ''} ${big.toLowerCase() === 'k' ? 'thousand' : big} ${one}s`;
      return `${number(n)} ${one}${n === '1' ? '' : 's'}` + (c && +c ? ` and ${number(c)} ${small === 'penny' ? 'pence' : small + (+c === 1 ? '' : 's')}` : '');
    })
    .replace(/\b(\d{1,2}):(\d\d)(?:\s?([ap])\.?m\b\.?)?/gi, (_, h, m, x) => number(h) + (+m ? ' ' + (+m < 10 ? 'oh ' : '') + number(m) : x ? '' : " o'clock") + (x ? ` ${x} m`.toUpperCase() : ''))
    .replace(/\b(\d{1,2})\s?([ap])\.?m\b\.?/gi, (_, h, x) => `${number(h)} ${x.toUpperCase()} M`)
    .replace(/\b(\d+)(st|nd|rd|th)\b/gi, (_, n) => ordinal(n))
    .replace(/(\d)\s?%/g, '$1 percent')
    .replace(/(\d)\s?[–-]\s?(?=\d)/g, '$1 to ')
    .replace(/\b(1[1-9]|20)\d\d\b(?![.,]\d)/g, year)
    .replace(/\d[\d,]*(?:\.\d+)?/g, decimal)
    .replace(/\bre-(?=[a-z])/gi, 'ree ')
    .replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/[=]/g, ' equals ')
    .replace(/[‘’]/g, "'").replace(/[*_`#>|~^\\/<\[\]{}]+/g, ' ').replace(/\s[–—-]+\s|—/g, ', ')
    .replace(/\s+/g, ' ').trim();
}

// ---- words ----
const LETTERS = { a: 'ˈA', b: 'bˈi', c: 'sˈi', d: 'dˈi', e: 'ˈi', f: 'ˈɛf', g: 'ʤˈi', h: 'ˈAʧ', i: 'ˈI', j: 'ʤˈA', k: 'kˈA', l: 'ˈɛl', m: 'ˈɛm', n: 'ˈɛn', o: 'ˈO', p: 'pˈi', q: 'kjˈu', r: 'ˈɑɹ', s: 'ˈɛs', t: 'tˈi', u: 'jˈu', v: 'vˈi', w: 'dˈʌbᵊlju', x: 'ˈɛks', y: 'wˈI', z: 'zˈi' };
const SPELL = [ // last resort for made-up names: longest spelling first
  ['tion', 'ʃən'], ['sion', 'ʒən'], ['ough', 'O'], ['eigh', 'A'], ['igh', 'I'], ['tch', 'ʧ'], ['sch', 'ʃ'], ['dge', 'ʤ'], ['air', 'ɛɹ'], ['ear', 'ɪɹ'], ['oor', 'ɔɹ'],
  ['ch', 'ʧ'], ['sh', 'ʃ'], ['th', 'θ'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'ŋ'], ['qu', 'kw'], ['kn', 'n'], ['wr', 'ɹ'], ['gh', 'ɡ'],
  ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['ai', 'A'], ['ay', 'A'], ['oa', 'O'], ['ow', 'O'], ['ou', 'W'], ['oi', 'Y'], ['oy', 'Y'], ['au', 'ɔ'], ['aw', 'ɔ'], ['ie', 'i'], ['ei', 'I'], ['ue', 'u'], ['ew', 'u'],
  ['ar', 'ɑɹ'], ['er', 'əɹ'], ['ir', 'ɜɹ'], ['or', 'ɔɹ'], ['ur', 'ɜɹ'],
  ...'bb b,dd d,ff f,gg ɡ,ll l,mm m,nn n,pp p,rr ɹ,ss s,tt t,zz z,cc k'.split(',').map(x => x.split(' ')),
  ...Object.entries({ a: 'æ', b: 'b', d: 'd', e: 'ɛ', f: 'f', g: 'ɡ', h: 'h', i: 'ɪ', j: 'ʤ', k: 'k', l: 'l', m: 'm', n: 'n', o: 'ɑ', p: 'p', r: 'ɹ', s: 's', t: 't', u: 'ʌ', v: 'v', w: 'w', x: 'ks', y: 'i', z: 'z' }),
];
const VOWEL = /[AIOQWYaeiouæɑɒɔəɛɜɪʊʌᵻ]/;
function spell(w) {
  let out = '', i = 0;
  while (i < w.length) {
    const rest = w.slice(i);
    if (rest === 'e' && i > 1) break;                                            // silent e at the end
    if (rest[0] === 'c' && !rest.startsWith('ch') && !rest.startsWith('ck') && !rest.startsWith('cc')) { out += /^c[eiy]/.test(rest) ? 's' : 'k'; i++; continue; }
    const long = /^([aiou])[bcdfgklmnprstvz]e$/.exec(rest);                      // make, time, home
    if (long) { out += { a: 'A', i: 'I', o: 'O', u: 'u' }[long[1]]; i++; continue; }
    if ((rest === 'a') && i) { out += 'ə'; break; }
    if ((rest === 'o') && i) { out += 'O'; break; }
    const hit = SPELL.find(([s]) => rest.startsWith(s));
    if (hit) { out += hit[1]; i += hit[0].length; } else i++;
  }
  const v = out.search(VOWEL);
  return v < 0 ? out : out.slice(0, v) + 'ˈ' + out.slice(v);
}
const addS = p => p + (/[szʃʒʧʤ]$/.test(p) ? 'ᵻz' : /[ptkfθ]$/.test(p) ? 's' : 'z');
const addEd = p => p + (/[td]$/.test(p) ? 'ᵻd' : /[pkfθʃsʧ]$/.test(p) ? 't' : 'd');

function known(w, d) { return d.get(w) ?? d.get(w.toLowerCase()) ?? d.get(w[0].toUpperCase() + w.slice(1).toLowerCase()); }
function ending(w, d) {
  const first = (...stems) => { for (const s of stems) { const p = s.length > 1 && known(s, d); if (p) return p; } };
  let p;
  if (/[^s]'?s$/.test(w) || /s'$/.test(w)) {
    const s = w.replace(/'?s'?$/, '');
    if ((p = first(s, ...(w.endsWith('ies') ? [w.slice(0, -3) + 'y'] : []), ...(w.endsWith('es') ? [w.slice(0, -2)] : [])))) return addS(p);
  }
  if (w.endsWith('ed')) { const s = w.slice(0, -2); if ((p = first(s, s + 'e', s.replace(/i$/, 'y'), s.replace(/(.)\1$/, '$1')))) return addEd(p); }
  if (w.endsWith('ing')) { const s = w.slice(0, -3); if ((p = first(s, s + 'e', s.replace(/(.)\1$/, '$1')))) return p + 'ɪŋ'; }
  if (w.endsWith('ly') && (p = first(w.slice(0, -2)))) return p + 'li';
  if (w.endsWith('er') && (p = first(w.slice(0, -2), w.slice(0, -1)))) return p + 'əɹ';
  for (const [pre, sound] of [['un', 'ʌn'], ['re', 'ɹi'], ['non', 'nɑn'], ['pre', 'pɹi']]) if (w.startsWith(pre) && w.length > pre.length + 3 && (p = known(w.slice(pre.length), d))) return sound + p;
}
/** Sounds of one word. */
export function word(w, accent = 'us') {
  const d = dictionary(accent);
  if (w.length > 1 && w.length < 6 && !/[aeiouy]/i.test(w) && !known(w, d)) return [...w.toLowerCase()].map(c => LETTERS[c]).join('');
  const l = w.toLowerCase();
  let p = known(w, d) ?? ending(l, d);
  if (p) return p;
  if (/^[A-Z]{2,4}$/.test(w)) return [...l].map(c => LETTERS[c]).join('');
  for (let i = l.length - 3; i >= 3; i--) {                                      // joined words: front + desk
    const a = known(l.slice(0, i), d), b = a && (known(l.slice(i), d) ?? ending(l.slice(i), d));
    if (b) return a + b.replace('ˌ', '').replace('ˈ', 'ˌ');
  }
  return spell(l.replace(/[^a-z]/g, ''));
}

/** The whole text as sound symbols, with punctuation kept for the pauses. */
export function phonemes(text, accent = 'us') {
  const t = readable(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[A-Za-z]+(?:'[A-Za-z]+)*'?|[.,!?;:…]+|["“”()]/g) ?? [];
  let out = '';
  t.forEach((w, i) => {
    if (/^[.,!?;:…]/.test(w)) { out = out.trimEnd() + w[0] + ' '; return; }
    if (/^["“”()]/.test(w)) return;
    const next = t[i + 1] ?? '', vowel = /^[aeiou]/i.test(next), l = w.toLowerCase();
    let p;
    if (l === 'the') p = vowel ? 'ði' : 'ðə';
    else if (w === 'a') p = 'ɐ';
    else if (w === 'A' && !/^[A-Z]$/.test(next)) p = 'ɐ';
    else if (l === 'to') p = /^[a-z]/i.test(next) ? (vowel ? 'tʊ' : 'tə') : 'tu';
    else if (w === 'I') p = 'ˌI';
    else p = word(w.replace(/'$/, ''), accent);
    out += p + ' ';
  });
  return out.trim();
}
