// Who should answer? A named teammate, the whole team, the one whose job fits, or the one who spoke last.
const near = (a, b) => { if (a === b) return true; if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++d > 1) return false; if (a.length >= b.length) i++; if (b.length >= a.length) j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
const words = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const COMMON = new Set('about after again also always anything because been before being could does done each every first from give good have help here into just keep know let like look make more most much need never only other over please read should some still take tell than thank that their them then there these they thing think this those time today want week were what when where which while will with work would your yours mine team name right'.split(' '));
const stem = w => w.replace(/(ings?|ies|ed|es|s)$/, '');

export function route(text, team, last) {
  const w = words(text), names = team.map(m => ({ m, n: words(m.name)[0] ?? '' }));
  if (/\b(everyone|everybody|all of you|the (whole |entire )?team|you all|you guys)\b/i.test(text) && !names.some(x => w[0] === x.n)) return [...team];
  const exact = new Set(w);
  const hits = []; w.forEach((x, i) => { const h = names.find(({ n }) => n === x) ?? (i < 3 ? names.find(({ n }) => !exact.has(n) && !COMMON.has(x) && near(x, n)) : null); if (h && !hits.some(y => y.m === h.m)) hits.push({ m: h.m, i }); });
  if (hits.length) {                                                                // "Mia and Otto, ..." asks both, "Mia, tell Otto ..." only Mia
    const both = [hits[0].m]; for (let k = 1; k < hits.length && hits[k].i - hits[k - 1].i <= (w[hits[k].i - 1] === 'and' ? 2 : 1); k++) both.push(hits[k].m);
    return both;
  }
  const said = new Set(w.filter(x => x.length > 3 && !COMMON.has(x)).map(stem));
  const scored = team.map(m => { const role = new Set(words(m.role).map(stem)), job = new Set(words(m.job).filter(x => x.length > 3 && !COMMON.has(x)).map(stem)); let s = 0; for (const x of said) s += role.has(x) ? 3 : job.has(x) ? 1 : 0; return { m, s }; }).sort((a, b) => b.s - a.s);
  if (scored[0]?.s > 0 && scored[0].s > (scored[1]?.s ?? 0) && (scored[0].s > 1 || !last)) return [scored[0].m];
  return [team.find(m => m.id === last) ?? team[0]];
}
/** True if the microphone only heard the teammate's own voice from the speakers. */
export function echo(heard, spoken) {
  const h = words(heard), s = new Set(words(spoken)); if (!h.length) return true;
  return h.filter(x => s.has(x)).length / h.length >= (h.length < 4 ? 1 : .7);
}
/** Takes our own words from the start of what was heard, when the person spoke right after or over them. */
export function unecho(heard, spoken) {
  const parts = heard.match(/[^.!?]+[.!?]*\s*/g) ?? []; while (parts.length > 1 && words(parts[0]).length > 2 && echo(parts[0], spoken)) parts.shift(); return parts.join('').trim();
}
export const noise = t => /^\W*((uh+|um+|hm+|mm+|mhm|ah+|oh|er+|huh|mm-hmm|uh-huh)\W*)*$/i.test(t);
