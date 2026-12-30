// Every rebalancing plan, worked out in the browser from plans.js: monthly on a
// day (1 to 31), weekly on a weekday (1 to 5) or daily. Fixed weights go by 'y',
// the last trading day of a year. A day that is not a trading
// day moves to the one before. Both the signal and the trade use that day's close.
const SIM = (() => {
  const P = window.PLANS;
  const zero = P.dates.indexOf('2020-12-31');
  const end = P.dates.length - 1;
  const time = P.dates.map((d) => Date.parse(d));
  const DAY = 864e5;
  const lastOn = (at) => time.findLastIndex((x) => x <= at);
  const cache = {};
  // Trading days (indexes) a plan trades on
  const daysOf = (key) => {
    if (cache[key]) return cache[key];
    const set = new Set(); const n = Number(key.slice(1));
    if (key === 'y') P.dates.forEach((d, i) => { if (i < end && P.dates[i + 1].slice(0, 4) !== d.slice(0, 4)) set.add(i); });
    else if (key === 'd') for (let i = zero - 1; i <= end; i++) set.add(i);
    else if (key[0] === 'w') {
      for (let at = time[0] + ((n - new Date(time[0]).getUTCDay() + 7) % 7) * DAY; at <= time[end]; at += 7 * DAY) set.add(lastOn(at));
    } else {
      for (let y = 2020, m = 10; ; m++) {
        const size = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); const at = Date.UTC(y, m, Math.min(n, size));
        if (at > time[end]) break;
        set.add(lastOn(at));
      }
    }
    return (cache[key] = [...set].filter((i) => i >= 0));
  };
  const runs = {};
  const run = (s, key) => {
    const id = s + key; if (runs[id]) return runs[id];
    const days = daysOf(key); const trades = new Set(days.filter((i) => i > zero));
    let at = days.findLast((i) => i <= zero); let value = 100; let units; let moves = 0; let was = '';
    const buy = (i, from) => {
      const h = P.fixed[s] ?? P.signals[s][from][1]; const total = h.reduce((a, [, r]) => a + r, 0);
      units = h.map(([n, r]) => [P.closes[n], (value * r) / total / P.closes[n][i]]);
      const now = h.map(([n, r]) => n + r).sort().join(); if (was && now !== was) moves++; was = now;
    };
    const line = [100]; buy(zero, at);
    for (let i = zero + 1; i <= end; i++) {
      value = units.reduce((a, [c, u]) => a + c[i] * u, 0); line.push(value);
      if (trades.has(i)) { at = i; buy(i, i); }
    }
    return (runs[id] = { line, days, moves, last: at });
  };
  const KEYS = { month: Array.from({ length: 31 }, (_, i) => `m${i + 1}`), week: [1, 2, 3, 4, 5].map((n) => `w${n}`), day: ['d'] };
  // Highest final value; the later day wins a tie
  const best = (s, every) => KEYS[every].reduce((a, k) => (run(s, k).line.at(-1) >= run(s, a).line.at(-1) ? k : a));
  return { P, zero, end, run, best, KEYS, daysOf };
})();
