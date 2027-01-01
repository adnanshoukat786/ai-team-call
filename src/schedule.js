/** The next time a task should run, as a timestamp. `null` when a one-time task is over. */
export function nextRun(when, from = Date.now()) {
  if (when.kind === 'hours') {                                                    // again and again, but only in working hours
    const min = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }, d = new Date(from);
    for (let i = 0; i < 9; i++, d.setDate(d.getDate() + 1)) {
      if (!when.weekend && d.getDay() % 6 === 0) continue;
      for (let t = min(when.time); t <= min(when.until); t += when.every) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, t).getTime(); if (x > from) return x; }
    }
    return null;
  }
  const [h, m] = when.time.split(':').map(Number);
  if (when.kind === 'once') { const [y, mo, d] = when.date.split('-').map(Number), t = new Date(y, mo - 1, d, h, m).getTime(); return t > from ? t : null; }
  const d = new Date(from); d.setHours(h, m, 0, 0);
  for (let i = 0; i < 9; i++) {
    const day = d.getDay(), fits = when.kind === 'daily' || (when.kind === 'weekdays' && day > 0 && day < 6) || (when.kind === 'weekly' && day === when.day);
    if (fits && d.getTime() > from) return d.getTime();
    d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0);
  }
  return null;
}

/** Starts due tasks. What should have run while the app was closed is only offered, never started by itself. */
export class Clock {
  constructor(store, { run, missed }) { Object.assign(this, { store, run, missed }); this.last = Date.now(); }
  start() { this.tick(true); this.timer = setInterval(() => this.tick(), 15_000); this.timer.unref(); }
  stop() { clearInterval(this.timer); }
  tick(first = false, now = Date.now()) {
    const asleep = now - this.last > 10 * 60_000; this.last = now;               // the computer was asleep
    let changed = false;
    for (const mate of this.store.team) for (const r of mate.routines) {
      if (!r.on || !r.next || r.next > now) continue;
      const late = (first || asleep) && now - r.next > 5 * 60_000;
      if (!late) this.run(mate, r); else if (r.when.kind !== 'hours') this.missed(mate, r);      // the next look comes soon anyway
      r.next = nextRun(r.when, now); if (r.when.kind === 'once') r.on = false;
      changed = true;
    }
    if (changed) this.store.saveTeam();
  }
}
