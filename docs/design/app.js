// The design prototype: every screen of docs/plan.md on real data. Route:
// Rebalancing plans come from plans-sim.js: ?every=month|week|day&on=best|1..31
// app.html#/<ko|en>/<home|strategies|month|canary|etf|watch|s/HAA|e/SPY>[?open=search|settings|login|account][&user=1]
const D = window.DATA;
// The first kind trades on a signal; the second holds fixed weights and only puts
// them back at the end of a year
const TIMING = Object.keys(SIM.P.signals);
const FIXED = Object.keys(SIM.P.fixed);
const STR = [...TIMING, ...FIXED];
const MIX = '60/40';
Object.assign(D.tickers, SIM.P.candles);
// Who made it, and when. Lines before publication are shaded
const MAKER = { HAA: 'Keller & Keuning · 2023', DAA: 'Keller & Keuning · 2018', VAA: 'Keller & Keuning · 2017', GTAA: 'Meb Faber · 2007', GEM: 'Gary Antonacci · 2014', ADM: 'Steve Hanly · 2018', PAA: 'Keller & Keuning · 2016', 'BAA-G4': 'Wouter Keller · 2022', 'BAA-G12': 'Wouter Keller · 2022', LAA: 'Wouter Keller · 2019', AW: 'Ray Dalio', PP: 'Harry Browne', GB: 'Portfolio Charts', BUF: 'Warren Buffett' };
const SINCE = { HAA: '2023-03-01', 'BAA-G4': '2022-08-01', 'BAA-G12': '2022-08-01' };
// A chart shows four strategies at most, so colours go by place and not by strategy
const SLOTS = ['--line-1', '--line-2', '--line-3', '--line-4'];
const TILE = { 'BAA-G4': 'G4', 'BAA-G12': 'G12', MA200: '200', BUF: '9:1', [MIX]: '6:4' };
const KINDS = ['stock', 'bond', 'goods', 'estate', 'cash'];
const PERIODS = [['p1m', 1], ['p6m', 6], ['ytd', 0], ['p1y', 12], ['p5y', 60], ['max', -1]];
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(`giants.${k}`)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(`giants.${k}`, JSON.stringify(v)); } catch { /* private mode */ } },
};

let lang = 'ko';
let period = 'p5y';
let order = 'byReturn';
let group = 'all';
let compared = [];
let detail = 'byYear';
let unit = 'day';
let tools = ['ma'];
// The signed-in reader's own list. In the app it lives in the database; here the
// browser stands in for it
let watched = [];
let pending = '';
let clean = [];
// The prototype only acts out the Google sign-in; nothing is sent anywhere
let user = null;
const SAMPLE = { name: 'Alex Kim', mail: 'alex@example.com' };

const t = (key, fill = {}) => {
  const word = window.WORDS[key]?.[lang === 'ko' ? 0 : 1];
  if (!word) throw new Error(`no ${lang} text for ${key}`);
  return Object.entries(fill).reduce((s, [k, v]) => s.replace(`{${k}}`, v), word);
};
const etfName = (n) => window.ETFS[n][lang === 'ko' ? 1 : 2];
const kindOf = (n) => window.ETFS[n][0];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayText = (d, year) => {
  const [y, m, n] = d.split('-').map(Number);
  if (lang === 'ko') return year ? `${y}년 ${m}월 ${n}일` : `${m}월 ${n}일`;
  return `${MON[m - 1]} ${n}${year ? `, ${y}` : ''}`;
};
const monthText = (d) => {
  const [y, m] = d.split('-').map(Number);
  return lang === 'ko' ? `${String(y).slice(2)}년 ${m}월` : `${MON[m - 1]} ${y}`;
};
const pct = (v, n = 2) => {
  const r = Number(v.toFixed(n));
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(n)}%`;
};
const usd = (v) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tone = (v) => (Number(v.toFixed(2)) > 0 ? 'up' : Number(v.toFixed(2)) < 0 ? 'down' : '');

const LAST = D.dates.length - 1;
const fromOf = (key) => {
  const months = PERIODS.find(([k]) => k === key)[1];
  if (months < 0) return 0;
  const [y, m, d] = D.dates[LAST].split('-').map(Number);
  const target = months === 0
    ? `${y - 1}-12-31`
    : new Date(Date.UTC(y, m - 1 - months, Math.min(d, new Date(Date.UTC(y, m - months, 0)).getUTCDate()))).toISOString().slice(0, 10);
  return Math.max(0, D.dates.findLastIndex((x) => x <= target));
};
const ret = (name, from, to = LAST) => (D.lines[name][to] / D.lines[name][from] - 1) * 100;
const falls = (name, from) => {
  let top = 0;
  return D.lines[name].slice(from).map((v) => { top = Math.max(top, v); return (v / top - 1) * 100; });
};
const factsOf = (name, from) => {
  const v = D.lines[name].slice(from);
  const moves = v.slice(1).map((x, i) => x / v[i] - 1);
  const mean = moves.reduce((a, b) => a + b, 0) / moves.length;
  const years = (Date.parse(D.dates[LAST]) - Date.parse(D.dates[from])) / 31557600000;
  const ends = D.dates.flatMap((d, i) => (i >= from && (i === LAST || D.dates[i + 1].slice(0, 7) !== d.slice(0, 7)) ? [i] : []));
  const ups = ends.slice(1).filter((e, i) => D.lines[name][e] > D.lines[name][ends[i]]).length;
  return {
    cagr: ((v.at(-1) / v[0]) ** (1 / years) - 1) * 100,
    fall: Math.min(...falls(name, from)),
    vol: Math.sqrt(moves.reduce((a, b) => a + (b - mean) ** 2, 0) / (moves.length - 1)) * Math.sqrt(252) * 100,
    ups, months: ends.length - 1,
  };
};
// Rebalancing plan: how often, and on which day. 'best' is each strategy's own
// highest return over the whole data, picked with hindsight
let every = 'month';
let on = 'best';
const plan = {};
const NOW = {}; const WAS = {};
const record = (s, i) => {
  const [mode, holdings, points] = SIM.P.signals[s]?.[i] ?? ['hold', SIM.P.fixed[s], []];
  const scores = SIM.P.groups[s].map(([n, g], k) => [n, g, points[k] ?? null]);
  // What it decides by: its canaries, or without any its own offensive ETFs
  const watch = scores.some(([, g]) => g === 'canary') ? 'canary' : 'offense';
  return { date: SIM.P.dates[i], mode, holdings, watch, scores };
};
const MONTH_ENDS = D.dates.flatMap((d, i) => (i === LAST || D.dates[i + 1].slice(0, 7) !== d.slice(0, 7) ? [i] : []));
// Ranks put every strategy on the same day: the last one, unless the reader picks a
// day. Each one's own best day would rank the luck of the day
const rankKey = (s) => (FIXED.includes(s) ? 'y' : every === 'day' ? 'd' : on === 'best' ? (every === 'week' ? 'w5' : 'm31') : `${every[0]}${on}`);
const RANK = {}; const HELD = {};
const setPlan = () => {
  for (const s of STR) {
    if (RANK[s] !== rankKey(s)) {
      RANK[s] = rankKey(s);
      const { line, last } = SIM.run(s, RANK[s]);
      D.lines[`rank ${s}`] = line; HELD[s] = record(s, last);
    }
    const key = FIXED.includes(s) ? 'y' : every === 'day' ? 'd' : on === 'best' ? SIM.best(s, every) : `${every[0]}${on}`;
    if (plan[s] === key) continue;
    plan[s] = key;
    const { line, days, last } = SIM.run(s, key);
    D.lines[s] = line;
    // What each of the last 24 months held at its end, before any trade at that close
    D.months[s] = MONTH_ENDS.slice(-24).map((to, k, all) => ({
      ...record(s, days.findLast((i) => (to === LAST ? i <= SIM.end : i < to + SIM.zero))),
      label: `${D.dates[to].slice(0, 7)}-01`, from: MONTH_ENDS[MONTH_ENDS.length - all.length + k - 1] ?? 0, to,
    }));
    NOW[s] = record(s, last);
    const same = JSON.stringify(NOW[s].holdings);
    const before = days.findLast((i) => JSON.stringify(record(s, i).holdings) !== same);
    WAS[s] = before === undefined ? NOW[s] : record(s, before);
  }
};
const weekday = (n) => new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 0, n));
const dayName = (n) => (lang === 'ko' ? n : `${n}${{ one: 'st', two: 'nd', few: 'rd', other: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)]}`);
const keyText = (key) => (key === 'y' ? t('yearEnd') : key === 'd' ? t('everyDay') : key[0] === 'w' ? t('onWeek', { d: weekday(Number(key.slice(1))) }) : key === 'm31' ? t('onLast') : t('onMonth', { d: dayName(Number(key.slice(1))) }));
const planText = () => (every === 'day' ? t('everyDay') : on === 'best' ? `${t(every === 'week' ? 'everyWeek' : 'everyMonth')} · ${t('bestDay')}` : keyText(`${every[0]}${on}`));
const planButton = (text = planText()) => `<button class="plan" data-open="plan"><span class="sub">${t('rebalance')}</span><b>${text}</b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>`;
const yearly = (s, key) => ((SIM.run(s, key).line.at(-1) / 100) ** (31557600000 / (Date.parse(D.dates[LAST]) - Date.parse(D.dates[0]))) - 1) * 100;
// The next trading day a plan trades on. New Year's Day is the only holiday ahead
const nextOf = (s) => {
  const key = plan[s]; const n = Number(key.slice(1));
  // Neither a weekend nor a holiday this December
  if (key === 'y') return `${D.dates[LAST].slice(0, 4)}-12-31`;
  const shut = (d) => [0, 6].includes(d.getUTCDay()) || d.toISOString().slice(5, 10) === '01-01';
  const at = new Date(`${D.dates[LAST]}T00:00:00Z`);
  for (let k = 1; k < 70; k++) {
    const d = new Date(at.getTime() + k * 864e5);
    if (key === 'd') { if (!shut(d)) return d.toISOString().slice(0, 10); continue; }
    const size = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    if (key[0] === 'w' ? d.getUTCDay() !== n : d.getUTCDate() !== Math.min(n, size)) continue;
    while (shut(d)) d.setUTCDate(d.getUTCDate() - 1);
    if (d > at) return d.toISOString().slice(0, 10);
  }
  return '';
};
const nowOf = (s) => NOW[s];
const heldBy = (n) => STR.flatMap((s) => { const r = nowOf(s).holdings.filter(([h]) => h === n).reduce((a, h) => a + h[1], 0); return r ? [[s, r]] : []; });
const priceOf = (n) => { const c = D.tickers[n]; const a = c.at(-1)[4]; const b = c.at(-2)[4]; return { price: a, move: a - b, rate: (a / b - 1) * 100 }; };
const total = () => {
  const sum = {};
  for (const s of STR) for (const [n, r] of nowOf(s).holdings) sum[n] = (sum[n] ?? 0) + r / STR.length;
  return Object.entries(sum).sort((a, b) => b[1] - a[1]);
};

// How much of a strategy has left for defense at a month-end, 0 to 100
const fleeOf = (m) => m.holdings.reduce((a, [, , d]) => a + d, 0);
const fleeAll = (i) => TIMING.reduce((a, s) => a + fleeOf(D.months[s][i]), 0) / TIMING.length;
// What each strategy watches for that, and whether it is all right
const watchOf = (s, m) => m.scores.filter(([, g]) => g === m.watch).map(([n, g, v]) => ({ n, g, v, ok: n === 'UE' ? v <= 0 : s === 'VAA' ? v >= 0 : v > 0 }));
// What a number stands for: [words, unit]
const unitOf = (s, g, n) => {
  if (n === 'UE') return ['jobs', lang === 'ko' ? '%p' : ' pp'];
  if (s === 'GTAA') return ['avg10', '%'];
  if (s === 'PAA') return ['avg12', '%'];
  if (s === 'GEM') return [g === 'canary' ? 'bill' : 'ret12', '%'];
  if (s === 'ADM') return [g === 'defense' ? 'ret1' : 'ret136', '%'];
  if (s === 'LAA' || s === 'MA200') return ['avg200', '%'];
  if (s.startsWith('BAA') && g !== 'canary') return ['avg13', '%'];
  return ['score', ''];
};
const signed = (v, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}${unit}`;

const I = {
  mark: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="var(--brand)"/><path d="M11 11h26v10H21v6h32v26H11V43h32v-6H11zM43 11h10v10H43z" fill="#fff"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.5S3 15.4 3 9.2A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 9 2.5c0 6.200-9 11.300-9 11.300z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.200 3.500 10v9.500c0 .8.700 1.500 1.500 1.500h4.500v-6h5v6H19c.8 0 1.500-.7 1.500-1.500V10z"/></svg>',
  strategies: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="12" width="5" height="9" rx="1.500"/><rect x="9.500" y="4" width="5" height="17" rx="1.500"/><rect x="16" y="9" width="5" height="12" rx="1.500"/></svg>',
  month: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 2.500v2H5A2 2 0 0 0 3 6.500V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.500a2 2 0 0 0-2-2h-2v-2h-2.200v2H9.200v-2zM5.200 10h13.600v8.800H5.200z"/></svg>',
  canary: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.500 7.200 18 6.400A4.200 4.200 0 0 0 10 7.800C9.600 11 7.500 13.400 3 15.500c1.800.9 3.700 1.200 5.500 1C10 18 12 18.500 13.800 18c3.400-.9 5-3.900 4.500-7.200-.1-.9-.1-1.700.2-2.400z"/><path d="M10.500 18.300v2.700M14 18v3" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 4 21 19.500H3z" fill="var(--flee)" stroke="var(--flee)" stroke-width="2.500"/><path d="M12 9.500v4.500M12 17v.1" stroke="var(--ink)" stroke-width="2.200"/></svg>',
  person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500"/></svg>',
  etf: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>',
};
const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const googleButton = () => `<button class="google" data-user="in">${GOOGLE}<span>${t('google')}</span></button>`;
const GLYPH = {
  stock: '<path d="m4 16 5-6 4 4 7-8" />',
  bond: '<path d="M6 3.500h12v17H6zM9.500 9h5M9.500 13h5"/>',
  goods: '<path d="M7 3.500h10v17H7zM7 9h10M7 15h10"/>',
  estate: '<path d="M4 20.500V10l8-6 8 6v10.500zM10 20.500v-6h4v6"/>',
  cash: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v10M9 9.500h4.500a1.800 1.800 0 0 1 0 3.600h-3a1.800 1.800 0 0 0 0 3.600"/>',
};
const label = (n) => (window.WORDS[`n_${n}`] ? t(`n_${n}`) : n);
const tile = (n, small = '') => (STR.includes(n) || n === MIX
  ? `<span class="tile own ${small}" aria-hidden="true">${small ? n[0] : TILE[n] ?? n}</span>`
  : `<span class="tile ${small}" style="background:var(--${kindOf(n)}-weak);color:var(--${kindOf(n)}-on)" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">${GLYPH[kindOf(n)]}</svg></span>`);
const link = (n) => `#/${lang}/${STR.includes(n) ? 's' : 'e'}/${n}`;
const nameOf = (n) => (STR.includes(n) ? t(`s_${n}`) : n === MIX ? t('mixName') : etfName(n));
const names = (n) => `<span class="names"><b>${label(n)}</b><span>${nameOf(n)}</span></span>`;
const heart = (n) => { const on = watched.includes(n); return `<button class="icon heart" data-heart="${n}" aria-pressed="${on}" aria-label="${t(on ? 'remove' : 'add', { n })}">${I.heart}</button>`; };
const seg = (id, items, on, label) => `<div class="seg" role="group" aria-label="${label}">${items.map(([k, text]) => `<button data-set="${id}" data-value="${k}" aria-pressed="${k === on}">${text}</button>`).join('')}</div>`;
const periodSeg = () => seg('period', PERIODS.map(([k]) => [k, t(k)]), period, t('chart'));
const dot = (n) => `<i class="dot" style="background:var(--${kindOf(n)})"></i>`;
const thin = (holdings) => `<span class="thin" aria-hidden="true">${holdings.map(([n, r]) => `<i style="flex:${r} 1 0;background:var(--${kindOf(n)})"></i>`).join('')}</span>`;
const share = (r) => `${Number(r.toFixed(1))}%`;
// Names outside, a thin bar only when there is something to split
const stack = (holdings) => `<span class="stack ${holdings.length > 1 ? 'many' : ''}"><span class="keys">${holdings.map(([n, r]) => `<span title="${n} ${share(r)}">${dot(n)}${n}<small>${share(r)}</small></span>`).join('')}</span>${holdings.length > 1 ? thin(holdings) : ''}</span>`;
const holdingRows = (holdings) => holdings.map(([n, r]) => `<a class="item" href="${link(n)}">${tile(n)}${names(n)}<span class="num"><b>${share(r)}</b></span></a>`).join('');
const spark = (v, w = 96, h = 32) => {
  const step = Math.max(1, Math.floor(v.length / 60));
  const p = v.filter((_, i) => i % step === 0 || i === v.length - 1);
  const hi = Math.max(...p); const lo = Math.min(...p);
  const y = (x) => (3 + ((hi - x) / (hi - lo || 1)) * (h - 6)).toFixed(1);
  const up = v.at(-1) >= v[0];
  const line = p.map((x, i) => `${i ? 'L' : 'M'}${((i / (p.length - 1)) * w).toFixed(1)} ${y(x)}`).join('');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${y(v[0])}H${w}" stroke="var(--axis)" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/><path d="${line}" fill="none" stroke="var(--${up ? 'up' : 'down'}-mark)" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
};
const change = (n) => { const p = priceOf(n); return `<span class="num"><b>${usd(p.price)}</b><span class="${tone(p.rate)}">${pct(p.rate)}</span></span>`; };
const mode = (m) => t(m.mode);

// Lines over the same days. `series`: [{ name, values(%) , color, dash, width, label }]
// The chart takes the height its side column has left over, so the two end together
const slack = () => {
  const [left, right] = $('.two').children;
  if (innerWidth < 1024) return 0;
  $('.two').style.alignItems = 'start';
  const more = right.offsetHeight - left.offsetHeight;
  $('.two').style.alignItems = '';
  return Math.max(0, more);
};
function plot(el, { series, from, height, area, ticks = true, floor, early = 0 }) {
  const el0 = el;
  const width = el0.clientWidth;
  const phone = width < 520;
  const labels = series.some((s) => s.label);
  const pen = (plot.pen ??= document.createElement('canvas').getContext('2d'));
  pen.font = `600 13px ${css('--font')}`;
  const tagOf = (s) => (phone ? s.short ?? s.name : `${s.name} ${pct(s.values.at(-1), 1)}`);
  const right = labels ? Math.ceil(Math.max(...series.filter((s) => s.label).map((s) => pen.measureText(tagOf(s)).width))) + 26 : 52;
  const W = width - right;
  const H = height - (ticks ? 26 : 6);
  const all = series.flatMap((s) => s.values);
  let hi = Math.max(0, ...all); let lo = Math.min(0, ...all);
  if (floor === undefined) { const pad = (hi - lo) * 0.06 || 1; hi += pad; lo -= pad; }
  const n = series[0].values.length;
  const x = (i) => (i / (n - 1 || 1)) * W;
  const y = (v) => 8 + ((hi - v) / (hi - lo || 1)) * (H - 14);
  const step = Math.max(1, Math.ceil(n / 240));
  const path = (v) => v.map((q, i) => (i % step === 0 || i === n - 1 ? `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q).toFixed(1)}` : '')).join('');
  const raw = (hi - lo) / 4; const mag = 10 ** Math.floor(Math.log10(raw));
  const unitOf = [1, 2, 5, 10].map((k) => k * mag).find((k) => k >= raw);
  const lines = []; for (let v = Math.ceil(lo / unitOf) * unitOf; v <= hi; v += unitOf) lines.push(Number(v.toFixed(6)));
  const marks = [];
  if (ticks) {
    const days = D.dates.slice(from);
    const long = n > 400; const size = long ? 4 : n > 30 ? 7 : 10;
    const starts = days.flatMap((d, i) => (i && d.slice(0, size) !== days[i - 1].slice(0, size) ? [i] : []));
    const every = Math.ceil(starts.length / (phone ? 5 : 8));
    for (const [k, i] of starts.entries()) if (k % every === 0 && x(i) > 16 && x(i) < W - 16) marks.push([x(i), long ? days[i].slice(0, 4) : size === 7 ? (lang === 'ko' ? `${Number(days[i].slice(5, 7))}월` : MON[Number(days[i].slice(5, 7)) - 1]) : dayText(days[i])]);
  }
  const ends = series.filter((s) => s.label).map((s) => ({ s, y: y(s.values.at(-1)) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 18);
  const over = (ends.at(-1)?.y ?? 0) - (H - 4);
  if (over > 0) for (let k = ends.length - 1; k >= 0; k--) ends[k].y = Math.min(ends[k].y, (ends[k + 1]?.y ?? H + 14) - 18);
  el.style.height = `${height}px`;
  el.innerHTML = `${early > 0 ? `<span class="early" style="width:${x(Math.min(early, n - 1))}px;height:${H}px"></span>${floor === undefined ? `<span class="early-tag">${t('early')}</span>` : ''}` : ''}<svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${lines.map((v) => `<path d="M0 ${y(v)}H${W}" stroke="${v === 0 ? 'var(--axis)' : 'var(--line)'}" ${v === 0 ? 'stroke-dasharray="3 3"' : ''}/>`).join('')}
  ${area ? `<path d="${path(series[0].values)}L${W} ${y(0)}L0 ${y(0)}z" fill="${series[0].color}" opacity=".1"/>` : ''}
  ${series.toReversed().map((s) => `<path d="${path(s.values)}" fill="none" stroke="${s.color}" stroke-width="${s.width ?? 2}" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/>`).join('')}</svg>
  ${ends.map(({ s, y: at }) => `<span class="tag" style="left:${W + 8}px;top:${at}px"><i class="dot" style="background:${s.color}"></i>${tagOf(s)}</span>`).join('')}
  ${lines.map((v) => `<span class="grid ${labels ? 'in' : ''}" style="left:${labels ? 0 : W + 8}px;top:${y(v) - (labels ? 9 : 0)}px">${v < 0 ? '−' : ''}${Math.abs(v)}%</span>`).join('')}
  ${marks.map(([at, text]) => `<span class="tick" style="left:${at}px">${text}</span>`).join('')}
  <span class="guide" style="height:${H}px" hidden></span><div class="tip" hidden></div>`;
  const guide = $('.guide', el); const tip = $('.tip', el);
  const hide = () => { guide.hidden = tip.hidden = true; el.dispatchEvent(new CustomEvent('read', { detail: null })); };
  const show = (i) => {
    guide.hidden = tip.hidden = false; guide.style.left = `${x(i)}px`;
    tip.innerHTML = `<b>${dayText(D.dates[from + i], true)}</b>${series.toSorted((a, b) => b.values[i] - a.values[i]).map((s) => `<div><span>${s.name}</span><b>${pct(s.values[i])}</b></div>`).join('')}`;
    const w = tip.offsetWidth; tip.style.left = `${Math.max(0, Math.min(width - w, x(i) > W / 2 ? x(i) - w - 12 : x(i) + 12))}px`;
    el.dispatchEvent(new CustomEvent('read', { detail: i }));
  };
  let at = n - 1;
  el.onpointermove = el.onpointerdown = (e) => { at = Math.round(Math.max(0, Math.min(1, (e.clientX - el.getBoundingClientRect().left) / W)) * (n - 1)); show(at); };
  el.onpointerleave = el.onpointercancel = hide;
  el.tabIndex = 0; el.setAttribute('role', 'img');
  el.setAttribute('aria-label', series.map((s) => `${s.name} ${pct(s.values.at(-1))}`).join(', '));
  el.onkeydown = (e) => { const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -21, PageUp: 21 }[e.key]; if (!k) return; e.preventDefault(); at = Math.max(0, Math.min(n - 1, at + k)); show(at); };
  el.onblur = hide;
}
const percents = (name, from) => D.lines[name].slice(from).map((v) => (v / D.lines[name][from] - 1) * 100);

// A line before its strategy was published was worked out later
const earlyOf = (s, from) => (SINCE[s] ? Math.max(0, D.dates.findIndex((d) => d >= SINCE[s]) - from) : 0);
const lineOf = (s, from, slot) => ({ name: label(s), short: label(s).length > 8 ? TILE[s] ?? s : label(s), values: percents(s, from), color: `var(${s === MIX ? '--mix' : SLOTS[slot]})`, dash: s === MIX, label: true });

// The ranking: every strategy by the chosen period and order
const rankOf = (from, list = STR) => list.map((s) => ({ s, r: ret(inRank(s), from), f: Math.min(...falls(inRank(s), from)) })).sort((a, b) => (order === 'byReturn' ? b.r - a.r : b.f - a.f));
const orderSeg = () => seg('order', [['byReturn', t('byReturn')], ['byFall', t('byFall')]], order, t('ranking'));
const groupSeg = () => seg('group', [['all', t('all')], ['timing', t('timing')], ['hold', t('hold')]], group, t('strategy'));
const inGroup = () => (group === 'timing' ? TIMING : group === 'hold' ? FIXED : STR);
const rankTable = (rows, from) => `<table class="table"><thead><tr><th></th><th class="l">${t('strategy')}</th><th>${t('ret')}</th><th class="hide-t hide-m">${t('rebalance')}</th><th class="hide-t">${t('trend')}</th><th>${t('fall')}</th><th>${t('now')}</th><th><span class="sr">${t('watch')}</span></th></tr></thead><tbody>
  ${rows.map(({ s, r, f, at }) => `<tr ${s === MIX ? 'class="base"' : `data-go="${link(s)}"`}><td class="l b">${at ?? ''}</td><td class="l">${s === MIX ? '<span class="row">' : `<a class="row" href="${link(s)}" style="min-height:56px">`}${tile(s)}${s === MIX ? `<span class="names"><b>${s}</b><span>${t('benchmark')}</span></span></span>` : `${names(s)}</a>`}</td><td><span class="pct ${tone(r)}">${pct(r)}</span>${order === 'byFall' ? `<span class="only-m sub">${t('fall')} ${pct(f, 1)}</span>` : ''}</td><td class="hide-t hide-m sub">${s === MIX ? t('yearEnd') : keyText(RANK[s])}</td><td class="hide-t hide-m">${spark(D.lines[inRank(s)].slice(from))}</td><td class="hide-m">${pct(f)}</td><td class="hide-m">${s === MIX ? stack([['SPY', 60], ['AGG', 40]]) : stack(HELD[s].holdings)}</td><td class="hide-m">${s === MIX ? '' : heart(s)}</td></tr>`).join('')}
  </tbody></table>`;
const status = (text) => `<div class="when"><b>${t('asOf', { d: dayText(D.dates[LAST]) })}</b>${planButton(text)}</div>`;
const rankText = () => keyText(rankKey(TIMING[0]));
const rankNote = () => (on === 'best' && every !== 'day' ? `<p class="sub caution">${t('rankNote', { d: rankText() })}</p>` : '');
const inRank = (s) => (s === MIX ? s : `rank ${s}`);

// One bar for each day a strategy could rebalance on: pick a bar, every chart follows
const everySeg = () => seg('every', [['month', t('everyMonth')], ['week', t('everyWeek')], ['day', t('everyDay')]], every, t('rebalance'));
const dayPanel = (s) => {
  const keys = every === 'day' ? [SIM.best(s, 'month'), SIM.best(s, 'week'), 'd'] : SIM.KEYS[every];
  const values = keys.map((k) => yearly(s, k)); const hi = Math.max(0, ...values); const lo = Math.min(0, ...values);
  const top = values.indexOf(hi); const span = hi - lo || 1; const base = (-lo / span) * 120;
  const bars = keys.map((k, i) => {
    const chosen = k === plan[s]; const name = every === 'day' ? keyText(k) : every === 'week' ? weekday(i + 1) : i === 30 ? t('lastDay') : i + 1;
    const go = k === 'd' ? 'data-set="every" data-value="day"' : `data-pick="${k}"`;
    return `<button ${go} aria-pressed="${chosen}" aria-label="${keyText(k)} ${pct(values[i], 1)}" title="${keyText(k)} ${pct(values[i], 1)}">${chosen || (i === top && Math.abs(i - keys.indexOf(plan[s])) > 5) || keys.length < 6 ? `<b style="bottom:${base + Math.max(0, values[i] / span) * 120 + 26}px">${pct(values[i], 1)}</b>` : ''}<i style="bottom:${base + Math.min(0, values[i] / span) * 120 + 24}px;height:${Math.max(3, (Math.abs(values[i]) / span) * 120)}px"></i><em>${name}</em></button>`;
  }).join('');
  return `<section class="panel"><div class="headbar"><div><h2 class="h2">${t('dayReturns')}</h2><p class="sub">${t('dayNote')}</p></div>${everySeg()}</div><div class="days n${keys.length}">${bars}</div><p class="sub hint"><span>${t(every === 'day' ? 'dailyNote' : 'hindsight')}</span><span>${t('moves', { v: Number((SIM.run(s, plan[s]).moves / 6).toFixed(SIM.run(s, plan[s]).moves < 6 ? 1 : 0)) })}</span></p></section>`;
};

// The figures the strategies decide by, each against the line that turns it.
// `high`: above the line is the bad side
const GAUGES = [
  { id: 'jobs', high: true, use: ['LAA'] },
  { id: 'spy', use: ['LAA', 'MA200'], unit: '$' },
  { id: 'edge', use: ['GEM'], from: ['GEM', 0], unit: 'pp' },
  { id: 'TIP', use: ['HAA'], from: ['HAA', 'TIP'] },
  { id: 'BND', use: ['DAA', 'BAA-G4', 'BAA-G12'], from: ['DAA', 'BND'] },
  { id: 'VWO', use: ['DAA', 'VAA', 'BAA-G4', 'BAA-G12'], from: ['DAA', 'VWO'] },
].map((g) => {
  if (g.id === 'jobs') return { ...g, rows: SIM.P.market.jobs };
  const start = MONTH_ENDS.at(-25) + SIM.zero;
  const at = g.from && (typeof g.from[1] === 'number' ? g.from[1] : SIM.P.groups[g.from[0]].findIndex(([n]) => n === g.from[1]));
  return { ...g, rows: SIM.P.dates.slice(start).map((d, i) => (g.from ? [d, SIM.P.signals[g.from[0]][start + i][2][at], 0] : [d, ...SIM.P.market.spy[start + i]])) };
});
// One line each from Gemini and Claude, written once a day by scripts/design/ai-note.ts
const aiNotes = () => (window.NOTES ? `<section class="panel ai"><h2 class="h2">${t('aiNote')}</h2><div class="says">${window.NOTES.notes.map((n) => `<figure><figcaption>${n.who}</figcaption><blockquote>${n[lang]}</blockquote></figure>`).join('')}</div><p class="sub">${t('aiFrom', { d: dayText(window.NOTES.date) })}</p></section>` : '');
const gaugeText = (g, v) => (g.unit === '$' ? usd(v) : g.id === 'jobs' ? `${v.toFixed(1)}%` : signed(v, g.unit === 'pp' ? (lang === 'ko' ? '%p' : ' pp') : ''));
const gaugeDay = (g, d) => (g.id === 'jobs' ? monthText(d) : dayText(d, true));
const gaugeCards = () => `<div class="gauges">${GAUGES.map((g) => {
  const [d, v, ref] = g.rows.at(-1); const ok = g.high ? v <= ref : v > ref;
  return `<div class="market"><div class="row between"><h3>${t(`g_${g.id}`)}</h3><span class="state">${ok ? I.canary : I.warn}${t(ok ? 'birdOn' : 'birdOff')}</span></div>
  <p><b>${gaugeText(g, v)}</b><span class="sub">${t(g.id === 'jobs' ? 'g_avg12' : g.id === 'spy' ? 'g_avg200' : 'g_zero', { v: gaugeText(g, ref) })}</span></p>
  <div class="gchart" data-gauge="${g.id}"></div><p class="ends sub"><span>${monthText(g.rows[0][0])}</span><span>${g.id === 'jobs' ? monthText(d) : dayText(d)}</span></p>
  <p class="uses">${g.use.map((s) => `<a href="${link(s)}?detail=rules">${label(s)}</a>`).join('')}</p></div>`;
}).join('')}</div>`;
function gaugeChart(el) {
  const g = GAUGES.find((x) => x.id === el.dataset.gauge); const n = g.rows.length; const W = el.clientWidth; const H = 96;
  const all = g.rows.flatMap(([, v, ref]) => [v, ref]); const hi = Math.max(...all); const lo = Math.min(...all);
  const x = (i) => (i / (n - 1)) * W; const y = (v) => 5 + ((hi - v) / (hi - lo || 1)) * (H - 10);
  const line = (pick) => g.rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(pick(r)).toFixed(1)}`).join('');
  const bad = ([, v, ref]) => (g.high ? Math.max(v, ref) : Math.min(v, ref));
  const back = g.rows.map((r, i) => `L${x(i).toFixed(1)} ${y(r[2]).toFixed(1)}`).reverse().join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${line(bad)}${back}z" fill="var(--flee)" opacity=".55"/><path d="${line((r) => r[2])}" fill="none" stroke="var(--sub)" stroke-width="1.500" stroke-dasharray="4 4"/><path d="${line((r) => r[1])}" fill="none" stroke="var(--ink)" stroke-width="1.800" stroke-linejoin="round"/></svg><span class="guide" style="height:${H}px" hidden></span><div class="tip" hidden></div>`;
  const guide = $('.guide', el); const tip = $('.tip', el); let at = n - 1;
  const show = (i) => {
    at = i; const [d, v, ref] = g.rows[i]; guide.hidden = tip.hidden = false; guide.style.left = `${x(i)}px`;
    tip.innerHTML = `<b>${gaugeDay(g, d)}</b><div>${g.from ? '' : `<span>${t(`g_${g.id}`)}</span>`}<b>${gaugeText(g, v)}</b></div>${g.from ? '' : `<div><span>${t('g_avg')}</span><b>${gaugeText(g, ref)}</b></div>`}`;
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, x(i) > W / 2 ? x(i) - tip.offsetWidth - 12 : x(i) + 12))}px`;
  };
  const hide = () => { guide.hidden = tip.hidden = true; };
  el.onpointermove = el.onpointerdown = (e) => show(Math.round(Math.max(0, Math.min(1, (e.clientX - el.getBoundingClientRect().left) / W)) * (n - 1)));
  el.onpointerleave = el.onpointercancel = el.onblur = hide;
  el.tabIndex = 0; el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `${t(`g_${g.id}`)} ${gaugeText(g, g.rows[n - 1][1])}`);
  el.onkeydown = (e) => { const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -21, PageUp: 21 }[e.key]; if (!k) return; e.preventDefault(); show(Math.max(0, Math.min(n - 1, at + k))); };
}

const screens = {
  home() {
    const from = fromOf(period);
    const rows = rankOf(from).slice(0, 3).map((x, i) => ({ ...x, at: i + 1 }));
    const all = [...rows, { s: MIX, r: ret(MIX, from), f: Math.min(...falls(MIX, from)) }];
    const strip = ['SPY', 'QQQ', 'VEA', 'TLT', 'GLD'].map((n) => { const p = priceOf(n); return `<a href="${link(n)}">${spark(D.tickers[n].slice(-60).map((c) => c[4]), 52, 32).replace('class="spark"', 'style="width:40px;height:32px"')}<span class="names"><b>${n === 'VEA' ? t('dev') : n === 'TLT' ? t('longBond') : etfName(n)}</b><span class="price">${usd(p.price)}</span><span class="${tone(p.rate)}"><small>${t('oneDay')}</small> ${pct(p.rate)}</span></span></a>`; }).join('') + `<a class="only-m all" href="#/${lang}/etf">${t('allEtfs')}</a>`;
    return {
      html: `<section class="panel">${status(rankText())}<div class="strip">${strip}</div></section>
      <div class="two first"><section class="panel"><div class="headbar"><h1 class="h2">${t('top3')}</h1>${periodSeg()}</div>${rankNote()}<div class="plot" id="main"></div></section>
      <div class="col side"><section class="panel"><a class="row between" href="#/${lang}/canary" style="min-height:var(--tap)"><h2 class="h2">${t('canary')}</h2><b class="gone">${t('fleeAt', { v: Math.round(fleeAll(D.months.HAA.length - 1)) })}</b></a><div class="mini">${rankOf(from, TIMING).slice(0, 4).map(({ s: x }) => { const f = Math.round(fleeOf(nowOf(x))); return `<a href="${link(x)}"><b>${label(x)}</b><span class="meter"><i style="width:${f}%"></i></span><span>${f}%</span></a>`; }).join('')}</div></section>
      <section class="panel grow"><a class="row between" href="#/${lang}/month" style="min-height:var(--tap)"><h2 class="h2">${t('mostHeld')}</h2><span class="sub">${t('viewAll')}</span></a>${total().slice(0, 4).map(([n]) => sideRow(n)).join('')}</section></div></div>
      ${aiNotes()}
      <section class="panel"><div class="headbar"><h2 class="h2">${t('ranking')} <span class="sub">${t(period)}</span></h2>${orderSeg()}</div>${rankTable(all, from)}<a class="more" href="#/${lang}/strategies">${t('allStrategies', { n: STR.length })}</a></section>`,
      draw: () => plot($('#main'), {
        from, height: innerWidth < 700 ? 280 : innerWidth < 1200 ? 340 : Math.max(340, $('.side').offsetHeight - 40 - $('.first .headbar').offsetHeight - 12 - ($('.caution')?.offsetHeight ?? 0)),
        series: all.map(({ s }, i) => ({ ...lineOf(s, from, i), values: percents(inRank(s), from) })),
      }),
    };
  },

  strategies() {
    const from = fromOf(period);
    const rows = rankOf(from, [...inGroup(), MIX]);
    let at = 0;
    return {
      html: `<section class="panel"><div class="headbar"><div><h1 class="h2">${t('strategies')} <span class="sub">${inGroup().length}</span></h1>${status(rankText())}</div>${periodSeg()}</div><div class="headbar">${groupSeg()}${orderSeg()}</div>${group === 'hold' ? '' : rankNote()}${rankTable(rows.map((x) => ({ ...x, at: x.s === MIX ? undefined : ++at })), from)}</section>`,
    };
  },

  s(s) {
    const from = fromOf(period);
    const f = factsOf(s, from);
    const now = nowOf(s);
    const years = [];
    const yearOf = (i) => D.dates[i].slice(0, 4);
    for (let i = 1; i <= LAST; i++) if (yearOf(i) !== yearOf(i - 1)) years.push({ y: yearOf(i), from: i - 1 });
    for (const [i, y] of years.entries()) y.r = ret(s, y.from, years[i + 1]?.from ?? LAST);
    const hi = Math.max(0, ...years.map((y) => y.r)); const lo = Math.min(0, ...years.map((y) => y.r));
    const k = 130 / (hi - lo || 1); const zero = 28 + hi * k;
    const bars = `<div class="bars">${years.map(({ y, r }) => { const h = Math.max(2, Math.abs(r) * k); return `<div><i style="top:${r >= 0 ? zero - h : zero}px;height:${h}px;background:var(--${r >= 0 ? 'up' : 'down'}-mark)"></i><span class="${tone(r)}" style="top:${r >= 0 ? zero - h - 24 : zero + h + 2}px">${pct(r, 1)}</span><em>${y}</em></div>`; }).join('')}</div>`;
    const fixed = FIXED.includes(s);
    const tab = fixed && detail === 'history' ? 'byYear' : detail;
    const list = D.months[s].toReversed();
    const hist = `<ul class="hist">${list.slice(0, 12).map((m) => { const r = ret(s, m.from, m.to); return `<li><span>${monthText(m.label)}</span>${stack(m.holdings)}<span class="r ${tone(r)}">${pct(r, 1)}</span></li>`; }).join('')}</ul>`;
    const attack = now.mode !== 'defense';
    const hide = now.mode !== 'offense';
    const rules = fixed ? `<p class="b">${t('holdRule')}</p><div class="fit">${holdingRows(now.holdings)}</div>` : `<div class="flow"><div><h3>${t('signal')} · ${t('basis', { d: dayText(now.date) })}</h3><div class="box on"><p>${t(`r_${s}1`)}</p><div class="scores">${watchOf(s, now).map(({ n, g, v }) => `<span><b>${n === 'UE' ? t('ue') : n}</b> <span class="${n === 'UE' ? '' : tone(v)}">${signed(v, unitOf(s, g, n)[1])}</span></span>`).join('')}</div></div></div>${I.arrow}
      <div><h3>${t('picks')}</h3><div class="box ${attack ? 'on' : ''}"><p>${t('offense')}</p><span class="sub">${t(`r_${s}2`)}</span></div><div class="box ${hide ? 'on' : ''}"><p>${t('defense')}</p><span class="sub">${t(`r_${s}3`)}</span></div></div>${I.arrow}
      <div><h3>${t('buys')}</h3>${holdingRows(now.holdings)}</div></div>`;
    let turn = 0;
    const ring = now.holdings.map(([n, r]) => { const len = r - (now.holdings.length > 1 ? 1 : 0); const out = `<circle r="15.915" cx="20" cy="20" fill="none" stroke="var(--${kindOf(n)})" stroke-width="4" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${25 - turn}"/>`; turn += r; return out; }).join('');
    return {
      title: label(s),
      html: `<header class="title"><button class="icon back" data-back aria-label="${t('back')}">${I.back}</button>${tile(s)}<div><h1>${label(s)}</h1><p class="sub">${t(`s_${s}`)}${MAKER[s] ? `<span class="maker">${MAKER[s]}</span>` : ''}</p></div>${heart(s)}<div class="when"><span class="sub">${t('next', { d: dayText(nextOf(s)) })}</span>${fixed ? '' : planButton()}</div></header>
      <div class="two"><section class="panel"><div class="headbar"><div><p class="big ${tone(ret(s, from))}" id="big">${pct(ret(s, from))}</p><p class="sub" id="when">${dayText(D.dates[from], true)}${lang === 'ko' ? ' ~ ' : ' – '}${dayText(D.dates[LAST], D.dates[LAST].slice(0, 4) !== D.dates[from].slice(0, 4))}</p></div>${periodSeg()}</div>
        <div class="plot" id="main"></div><p class="sub" style="margin:12px 0 4px;font-size:var(--t-13)">${t('drawdown')}</p><div class="plot" id="fall"></div>
        <div class="chips" role="group" aria-label="${t('compare')}" style="margin-top:16px">${[MIX, ...rankOf(from).map((x) => x.s).filter((o) => o !== s)].map((o) => `<button class="chip" data-compare="${o}" aria-pressed="${compared.includes(o)}">${label(o)}</button>`).join('')}</div></section>
        <div class="col"><section class="panel now"><h2 class="h2">${t('now')}</h2><div class="donut"><svg viewBox="0 0 40 40" width="176" aria-hidden="true">${ring}</svg><div>${mode(now)}<small>${keyText(plan[s])}</small></div></div><div>${holdingRows(now.holdings)}</div></section><section class="panel"><div class="row between"><h2 class="h2">${t('perf')}</h2><span class="sub">${t(period)}</span></div><dl class="facts"><div><dt>${t('cagr')}</dt><dd>${pct(f.cagr, 1)}</dd></div><div><dt>${t('fall')}</dt><dd>${pct(f.fall, 1)}</dd></div><div><dt>${t('vol')}</dt><dd>${f.vol.toFixed(1)}%</dd></div><div><dt>${t('upMonths')}</dt><dd>${f.ups}/${f.months}</dd></div></dl></section></div></div>
      ${fixed ? '' : dayPanel(s)}
      <section class="panel"><div class="pills" role="tablist">${['byYear', 'history', 'rules'].filter((d) => !fixed || d !== 'history').map((d) => `<button role="tab" data-set="detail" data-value="${d}" aria-selected="${d === tab}">${t(d)}</button>`).join('')}</div>${{ byYear: bars, history: hist, rules }[tab]}</section>`,
      draw() {
        const up = ret(s, from) >= 0;
        const others = compared.filter((o) => o !== s);
        const own = { ...lineOf(s, from, 0), width: 2.4, label: others.length > 0 };
        if (!others.length) own.color = `var(--${up ? 'up' : 'down'}-mark)`;
        const main = (more) => plot($('#main'), { from, height: (innerWidth < 700 ? 260 : 300) + more, area: !others.length, early: earlyOf(s, from), series: [own, ...others.map((o, i) => lineOf(o, from, i + 1))] });
        main(0);
        plot($('#fall'), { from, height: 120, area: true, floor: 0, early: earlyOf(s, from), series: [{ name: label(s), values: falls(s, from), color: 'var(--sub)', width: 1.8 }] });
        const more = slack();
        if (more) main(more);
        $('#main').addEventListener('read', (e) => { const v = own.values[e.detail ?? own.values.length - 1]; $('#big').textContent = pct(v); $('#big').className = `big ${tone(v)}`; });
      },
    };
  },

  month() {
    const from = fromOf('p1m');
    const rows = inGroup().map((s) => {
      const before = WAS[s]; const m = nowOf(s); const r = ret(s, from); const same = FIXED.includes(s);
      return `<li class="mrow ${same ? 'same' : ''}"><a class="row who" href="${link(s)}"><span class="names"><b>${label(s)}</b><span>${keyText(plan[s])}</span></span><span class="mode">${same ? '' : mode(m)}</span></a><div class="was"><small>${t('lastMonth')}</small>${same ? `<span class="sub">${t('noChange')}</span>` : stack(before.holdings)}</div><span class="to">${same ? '' : I.arrow}</span><div class="holds"><small>${t('now')}</small>${m.holdings.map(([n, v]) => `<a class="hold" href="${link(n)}">${tile(n)}<span class="names"><b>${n} <em>${share(v)}</em></b><span>${etfName(n)}</span></span></a>`).join('')}</div><div class="so"><small>${t('monthRet')}</small><b class="${tone(r)}">${pct(r)}</b></div></li>`;
    }).join('');
    // The last 12 months by kind of asset, one column a month. Fixed weights never change
    const year = D.months.HAA.slice(-12).map((m) => m.label);
    const mixOf = (m) => KINDS.map((k) => [k, m.holdings.reduce((a, [n, r]) => a + (kindOf(n) === k ? r : 0), 0)]).filter(([, r]) => r > 0);
    const kinds = KINDS.filter((k) => TIMING.some((s) => D.months[s].slice(-12).some((m) => mixOf(m).some(([x]) => x === k))));
    const map = (list) => `<div class="mixmap">${list.map((s) => `<a href="${link(s)}?detail=history"><b>${label(s)}</b>${D.months[s].slice(-12).map((m) => { const text = `${monthText(m.label)} · ${mixOf(m).map(([k, r]) => `${t(k)} ${share(r)}`).join(', ')}`; return `<span class="mixcol" title="${text}">${mixOf(m).map(([k, r]) => `<i style="flex:${r} 1 0;background:var(--${k})"></i>`).join('')}<span class="sr">${text}</span></span>`; }).join('')}</a>`).join('')}<p aria-hidden="true"><b></b>${year.map((d) => `<span>${lang === 'ko' ? Number(d.slice(5, 7)) : MON[Number(d.slice(5, 7)) - 1][0]}</span>`).join('')}</p></div>`;
    const half = Math.ceil(TIMING.length / 2);
    return {
      html: `<section class="panel"><div class="headbar"><div><h1 class="h2">${t('month')}</h1>${status()}</div>${groupSeg()}</div><p class="mhead" aria-hidden="true"><span>${t('strategy')}</span><span>${t('lastMonth')}</span><span></span><span>${t('now')}</span><span>${t('monthRet')}</span></p><ul>${rows}</ul></section>
      ${group === 'hold' ? '' : `<section class="panel"><h2 class="h2">${t('mixYear')}</h2><p class="kinds">${kinds.map((k) => `<span><i class="dot" style="background:var(--${k})"></i>${t(k)}</span>`).join('')}</p><div class="maps">${map(TIMING.slice(0, half))}${map(TIMING.slice(half))}</div></section>`}`,
    };
  },

  canary() {
    const left = TIMING.map((s) => Math.round(fleeOf(nowOf(s))));
    const a = left.filter((f) => f === 100).length; const c = left.filter((f) => f === 0).length;
    const count = { n: TIMING.length, a, b: TIMING.length - a - c, c };
    const flee = Math.round(fleeAll(D.months.HAA.length - 1));
    const arc = (from, to, color) => (to > from ? `<path d="M20 100A80 80 0 0 1 180 100" pathLength="100" fill="none" stroke="var(--${color})" stroke-width="16" stroke-dasharray="${to - from} 200" stroke-dashoffset="${-from}"/>` : '');
    const rows = TIMING.map((s) => {
      const m = nowOf(s); const f = Math.round(fleeOf(m));
      return `<li class="coal"><a class="row" href="${link(s)}">${tile(s)}${names(s)}</a><div class="birds ${watchOf(s, m).length > 4 ? 'many' : ''}">${watchOf(s, m).map(({ n, g, v, ok }) => { const [word, unit] = unitOf(s, g, n); const own = n === 'UE'; return `<${own ? 'span' : `a href="${link(n)}"`} class="bird ${ok ? '' : 'off'}">${ok ? I.canary : I.warn}<b>${own ? t('ue') : n}</b><span><em>${t(`b_${word}`)}</em> ${signed(v, unit)}</span><span class="sr">${t(ok ? 'birdOn' : 'birdOff')}</span></${own ? 'span' : 'a'}>`; }).join('')}</div><p class="sub">${t(`c_${s}`)}</p><div class="leave"><b>${t('fleeAt', { v: f })}</b><span class="sub">${t('basis', { d: dayText(m.date) })}</span><span class="meter"><i style="width:${f}%"></i></span></div></li>`;
    }).join('');
    return {
      html: `<div class="half"><section class="panel"><div class="headbar"><div><h1 class="h2">${t('canary')}</h1>${status()}</div></div>
        <div class="gauge"><div class="dial"><svg viewBox="0 0 200 112" aria-hidden="true">${arc(0, flee, 'flee')}${arc(flee, 100, 'stay')}</svg><p><span>${t('flee')}</span><b>${flee}%</b></p></div>
        <dl><div><dt><i style="background:var(--flee)"></i>${t('flee')}</dt><dd>${flee}%</dd></div><div><dt><i style="background:var(--stay)"></i>${t('stay')}</dt><dd>${100 - flee}%</dd></div><p class="b">${t('fleeCount', count)}</p><p class="sub">${t('gaugeNote', { n: TIMING.length })}</p></dl></div></section>
      <section class="panel"><h2 class="h2" style="margin-bottom:12px">${t('fleeHistory')}</h2><div class="months" id="months"></div></section></div>
      <section class="panel"><h2 class="h2">${t('market')}</h2><p class="sub hint0">${t('marketNote')}</p><p class="row sub key"><span class="row"><i class="dash"></i>${t('g_line')}</span><span class="row"><i class="zone"></i>${t('g_risk')}</span></p>${gaugeCards()}</section>
      <section class="panel"><h2 class="h2">${t('birds')}</h2><p class="row sub key"><span class="row">${I.canary}${t('birdOn')}</span><span class="row">${I.warn}${t('birdOff')}</span></p><ul>${rows}</ul></section>`,
      draw() { fleeMonths($('#months')); for (const el of $$('.gchart')) gaugeChart(el); },
    };
  },

  etf() {
    return { html: KINDS.map((k) => `<section class="panel"><h2 class="h2" style="margin-bottom:4px">${t(k)}</h2><div class="grid2">${Object.keys(window.ETFS).filter((n) => kindOf(n) === k).map(etfRow).join('')}</div></section>`).join('') };
  },

  watch() {
    const own = watched.filter((n) => STR.includes(n)); const rest = watched.filter((n) => !STR.includes(n));
    const from = fromOf('ytd');
    const list = () => `<div class="grid2">${own.map((s) => `<div class="etfrow"><a href="${link(s)}">${tile(s)}${names(s)}</a>${spark(D.lines[s].slice(from))}<span class="num"><b class="${tone(ret(s, from))}">${pct(ret(s, from))}</b><span class="sub">${t('ytd')}</span></span>${heart(s)}</div>`).join('')}${rest.map(etfRow).join('')}</div>`;
    const empty = () => `<div class="empty">${I.heart}<b class="b" style="font-size:var(--t-17)">${t('empty')}</b><a class="main-button" href="#/${lang}/etf">${t('seeAll')}</a></div>`;
    const guest = () => `<div class="empty">${I.heart}<b class="b" style="font-size:var(--t-17)">${t('guest')}</b><span class="sub">${t('guestNote')}</span>${googleButton()}</div>`;
    return { html: `<section class="panel"><h1 class="h2">${t('watch')}</h1>${!user ? guest() : watched.length ? list() : empty()}</section>` };
  },

  e(n) {
    const p = priceOf(n);
    const held = heldBy(n);
    const candle = D.tickers[n];
    const year = candle.slice(-252);
    const high = Math.max(...year.map((c) => c[2])); const low = Math.min(...year.map((c) => c[3]));
    const moves = ['p1m', 'p6m', 'ytd', 'p1y'].map((k) => { const day = D.dates[fromOf(k)]; const c = candle.findLast((x) => x[0] <= day); return c && [k, (p.price / c[4] - 1) * 100]; }).filter(Boolean);
    const months = D.months.HAA.map((m) => m.label);
    // Those that can buy it, the largest weight first; beside the chart there is room for five
    const weight = (s) => held.find(([x]) => x === s)?.[1] ?? 0;
    const who = STR.filter((s) => nowOf(s).scores.some(([x]) => x === n)).sort((a, b) => weight(b) - weight(a));
    const past = who.filter((s) => FIXED.includes(s) || D.months[s].some((m) => m.holdings.some(([h]) => h === n)));
    const kindTools = ['ma', 'bb', 'rsi', 'macd'];
    return {
      title: n,
      html: `<header class="title"><button class="icon back" data-back aria-label="${t('back')}">${I.back}</button>${tile(n)}<div><h1>${n}</h1><p class="sub">${etfName(n)}</p></div>${heart(n)}</header>
      <div class="two"><section class="panel"><div class="headbar"><div><p class="big">${usd(p.price)}</p><p class="b ${tone(p.rate)}">${p.move > 0 ? '+' : p.move < 0 ? '−' : ''}${usd(Math.abs(p.move))} (${pct(p.rate)})</p></div>${seg('unit', [['day', t('day')], ['week', t('week')], ['month', t('monthly')]], unit, t('chart'))}</div>
        <div class="chips" role="group" aria-label="${t('chart')}" style="margin-bottom:12px">${kindTools.map((k) => `<button class="chip" data-tool="${k}" aria-pressed="${tools.includes(k)}">${k === 'rsi' ? 'RSI' : k === 'macd' ? 'MACD' : t(k)}</button>`).join('')}</div>
        <div class="lw m${tools.filter((k) => k === 'rsi' || k === 'macd').length}" id="lw"><div class="legend" id="legend"></div></div></section>
        <div class="col"><section class="panel"><h2 class="h2">${t('heldBy')}</h2>${who.slice(0, 5).map((s) => { const r = weight(s); const [, g, v] = nowOf(s).scores.findLast(([x, , p]) => x === n && p !== null) ?? []; const [word, unit] = g ? unitOf(s, g, n) : []; return `<a class="item" href="${link(s)}">${tile(s)}<span class="names"><b>${label(s)}</b><span>${g ? `${t(`u_${word}`)} ${signed(v, unit)}` : keyText(plan[s])}</span></span><span class="num">${r ? `<b>${share(r)}</b>` : `<span class="sub">${t('heldNone')}</span>`}</span></a>`; }).join('')}</section>
        <section class="panel"><h2 class="h2">${t('range52')}</h2><div class="range"><span><i style="left:${((p.price - low) / (high - low || 1)) * 100}%"></i></span><p><b>${usd(low)}</b><b>${usd(high)}</b></p></div></section>
        <section class="panel grow"><h2 class="h2">${t('changes')}</h2><dl class="moves">${moves.map(([k, r]) => `<div><dt>${t(k)}</dt><dd class="${tone(r)}">${pct(r)}</dd></div>`).join('')}</dl></section></div></div>
      ${past.length ? `<section class="panel"><h2 class="h2" style="margin-bottom:12px">${t('heldHistory')}</h2><div class="cells">${past.map((s) => `<b>${label(s)}</b>${D.months[s].map((m) => { const r = m.holdings.filter(([h]) => h === n).reduce((a, h) => a + h[1], 0); return `<i ${r ? `style="background:var(--${kindOf(n)}-on);opacity:${0.35 + 0.65 * (r / 100)}"` : ''} title="${monthText(m.label)} ${label(s)} ${share(r)}"></i>`; }).join('')}`).join('')}<span></span>${months.map((d, i) => `<em>${i % 6 === 0 ? monthText(d) : ''}</em>`).join('')}</div></section>` : ''}`,
      draw() {
        const more = slack();
        if (more) $('#lw').style.height = `${$('#lw').offsetHeight + more}px`;
        candles(n);
      },
    };
  },
};
function fleeMonths(el) {
  const all = D.months.HAA.map((m, i) => ({ d: m.label, f: Math.round(fleeAll(i)) }));
  const n = all.length;
  el.innerHTML = `${[100, 50, 0].map((v) => `<span class="line" style="bottom:${24 + v * 1.6}px"><em>${v}%</em></span>`).join('')}<div class="cols">${all.map(({ f }) => `<i style="height:${f * 1.6}px"></i>`).join('')}</div>${all.map(({ d }, i) => ((n - 1 - i) % 6 === 0 ? `<span class="tick" style="left:calc(36px + (100% - 36px) * ${(i + 0.5) / n})">${monthText(d)}</span>` : '')).join('')}<div class="tip" hidden></div>`;
  const cols = $$('.cols i', el); const tip = $('.tip', el); let at = n - 1;
  const show = (i) => {
    at = i; cols.forEach((c, k) => c.classList.toggle('on', k === i)); tip.hidden = false;
    tip.innerHTML = `<b>${monthText(all[i].d)}</b><div><span>${t('flee')}</span><b>${all[i].f}%</b></div><div><span>${t('stay')}</span><b>${100 - all[i].f}%</b></div>`;
    const x = cols[i].offsetLeft + cols[i].offsetWidth / 2 + 36;
    tip.style.left = `${Math.max(0, Math.min(el.clientWidth - tip.offsetWidth, x > el.clientWidth / 2 ? x - tip.offsetWidth - 16 : x + 16))}px`;
  };
  const hide = () => { tip.hidden = true; for (const c of cols) c.classList.remove('on'); };
  el.onpointermove = el.onpointerdown = (e) => { const r = el.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left - 36) / (r.width - 36)) * n)))); };
  el.onpointerleave = el.onpointercancel = el.onblur = hide;
  el.tabIndex = 0; el.setAttribute('role', 'img');
  el.setAttribute('aria-label', all.map(({ d, f }) => `${monthText(d)} ${f}%`).join(', '));
  el.onkeydown = (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return; e.preventDefault(); show(tip.hidden ? at : Math.max(0, Math.min(n - 1, at + k))); };
}
const etfRow = (n) => `<div class="etfrow"><a href="${link(n)}">${tile(n)}${names(n)}</a>${spark(D.tickers[n].slice(-125).map((c) => c[4]))}${change(n)}${heart(n)}</div>`;

const sma = (v, k) => v.map((_, i) => (i < k - 1 ? null : v.slice(i - k + 1, i + 1).reduce((a, b) => a + b, 0) / k));
const ema = (v, k) => { let e; let seen = 0; let sum = 0; return v.map((x) => { if (x === null) return null; seen++; if (seen < k) { sum += x; return null; } e = seen === k ? (sum + x) / k : x * (2 / (k + 1)) + e * (1 - 2 / (k + 1)); return e; }); };
const rsi = (v, k = 14) => { let g = 0; let l = 0; return v.map((x, i) => { if (!i) return null; const d = x - v[i - 1]; const up = Math.max(d, 0); const dn = Math.max(-d, 0); if (i <= k) { g += up / k; l += dn / k; return i < k ? null : 100 - 100 / (1 + g / (l || 1e-9)); } g = (g * (k - 1) + up) / k; l = (l * (k - 1) + dn) / k; return 100 - 100 / (1 + g / (l || 1e-9)); }); };
function candles(n) {
  const L = window.LightweightCharts; const box = $('#lw');
  const groups = new Map();
  for (const c of D.tickers[n]) {
    const day = new Date(`${c[0]}T00:00Z`);
    const key = unit === 'day' ? c[0] : unit === 'month' ? c[0].slice(0, 7) : new Date(day - ((day.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    const g = groups.get(key);
    if (!g) groups.set(key, { time: c[0], open: c[1], high: c[2], low: c[3], close: c[4], volume: c[5] });
    else { g.time = c[0]; g.high = Math.max(g.high, c[2]); g.low = Math.min(g.low, c[3]); g.close = c[4]; g.volume += c[5]; }
  }
  const rows = [...groups.values()]; const close = rows.map((r) => r.close);
  const up = css('--up-mark'); const down = css('--down-mark');
  const chart = L.createChart(box, {
    autoSize: true, layout: { attributionLogo: false, background: { color: 'transparent' }, textColor: css('--sub'), fontFamily: css('--font'), fontSize: 12, panes: { separatorColor: css('--line'), enableResize: false } },
    grid: { vertLines: { visible: false }, horzLines: { color: css('--line') } }, rightPriceScale: { borderVisible: false }, timeScale: { borderColor: css('--line'), rightOffset: 2 },
    localization: { locale: lang === 'ko' ? 'ko-KR' : 'en-US', dateFormat: lang === 'ko' ? 'yyyy.MM.dd' : 'MMM dd, yyyy' }, crosshair: { mode: 0 }, handleScale: { mouseWheel: false }, handleScroll: { mouseWheel: false, vertTouchDrag: false },
  });
  clean.push(() => chart.remove());
  chart.addSeries(L.CandlestickSeries, { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false }).setData(rows);
  const vol = chart.addSeries(L.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
  vol.setData(rows.map((r) => ({ time: r.time, value: r.volume, color: `${r.close >= r.open ? up : down}55` })));
  chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
  chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.12, bottom: 0.2 } });
  const line = (v, color, pane = 0, width = 1.5) => { const q = chart.addSeries(L.LineSeries, { color, lineWidth: width, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }, pane); q.setData(rows.flatMap((r, i) => (v[i] === null ? [] : [{ time: r.time, value: v[i] }]))); return q; };
  const legend = [];
  if (tools.includes('ma')) for (const [k, c] of [[5, '#0d9488'], [20, '#7c3aed'], [60, '#d97706'], [120, '#854d0e']]) if (rows.length > k) { line(sma(close, k), c); legend.push(`<span style="color:${c}">${t('ma')} ${k}</span>`); }
  if (tools.includes('bb')) {
    const mid = sma(close, 20); const dev = close.map((_, i) => (i < 19 ? null : Math.sqrt(close.slice(i - 19, i + 1).reduce((a, x) => a + (x - mid[i]) ** 2, 0) / 20)));
    for (const k of [-2, 0, 2]) line(mid.map((m, i) => (m === null ? null : m + k * dev[i])), k ? '#64748b' : '#a8b2bf');
    legend.push(`<span style="color:#64748b">${t('bb')} 20, 2</span>`);
  }
  let pane = 1;
  if (tools.includes('rsi')) { const q = line(rsi(close), '#7c3aed', pane, 2); for (const price of [70, 30]) q.createPriceLine({ price, color: css('--axis'), lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: price === 70 ? 'RSI 14' : '' }); pane++; }
  if (tools.includes('macd')) {
    const a = ema(close, 12); const b = ema(close, 26); const m = a.map((x, i) => (x === null || b[i] === null ? null : x - b[i])); const sig = ema(m, 9);
    const h = chart.addSeries(L.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, pane);
    h.setData(rows.flatMap((r, i) => (sig[i] === null ? [] : [{ time: r.time, value: m[i] - sig[i], color: `${m[i] >= sig[i] ? up : down}88` }])));
    line(m, '#191f28', pane); line(sig, '#d97706', pane).createPriceLine({ price: 0, color: css('--axis'), lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: 'MACD 12, 26, 9' });
  }
  chart.panes().forEach((q, i) => q.setStretchFactor(i ? 1 : 3.4));
  $('#legend').innerHTML = legend.join('');
  const show = box.clientWidth < 500 ? 60 : 130;
  chart.timeScale().setVisibleLogicalRange({ from: Math.max(-1, rows.length - show), to: rows.length + 1 });
}

const settings = () => `<div class="row between"><h2 class="h2">${t('settings')}</h2><button class="icon" data-close aria-label="${t('close')}" style="font-size:22px">✕</button></div>
 <div class="opt"><p class="b">${t('language')}</p>${seg('lang', [['ko', '한국어'], ['en', 'English']], lang, t('language'))}</div>
 <div class="opt"><p class="b">${t('colours')}</p><div class="set">${[['red', 'redUp', '#f04452', '#3182f6'], ['green', 'greenUp', '#12a366', '#f04452']].map(([k, w, a, b]) => `<button data-set="updown" data-value="${k}" aria-pressed="${updown() === k}">${t(w)}<svg viewBox="0 0 52 24" aria-hidden="true"><path d="M8 4v16M22 8v14" stroke="${a}" stroke-width="7"/><path d="M36 2v14M48 8v14" stroke="${b}" stroke-width="7"/></svg></button>`).join('')}</div></div>`;
const planSheet = () => `<div class="row between"><h2 class="h2">${t('rebalance')}</h2>${shut()}</div><div class="opt">${everySeg()}</div>
 ${every === 'day' ? '' : `<div class="opt"><button class="bestday" data-set="on" data-value="best" aria-pressed="${on === 'best'}"><b>${t('bestDay')}</b><span class="sub">${t('bestEach')}</span></button><div class="dates ${every}">${SIM.KEYS[every].map((k, i) => `<button data-set="on" data-value="${i + 1}" aria-pressed="${on === String(i + 1)}">${every === 'week' ? weekday(i + 1) : i === 30 ? t('lastDay') : i + 1}</button>`).join('')}</div></div>`}
 <p class="sub note">${t('planScope')}<br>${t(every === 'day' ? 'dailyNote' : 'hindsight')}</p>`;
const shut = () => `<button class="icon" data-close aria-label="${t('close')}" style="font-size:22px">✕</button>`;
const login = () => `<div class="row between"><h2 class="h2">${t('login')}</h2>${shut()}</div><p class="ask">${t('loginWhy')}</p>${googleButton()}<p class="sub note">${t('loginNote')}</p>`;
const account = (sure) => `<div class="row between"><h2 class="h2">${t('account')}</h2>${shut()}</div><div class="row me"><span class="face">${user.name[0]}</span><span class="names"><b>${user.name}</b><span>${user.mail}</span></span></div>
 ${sure ? `<p class="ask">${t('deleteAsk')}</p><div class="pair"><button class="plain" data-open="account">${t('cancel')}</button><button class="main-button" data-user="delete">${t('deleteDo')}</button></div>` : `<div class="pair"><button class="plain" data-user="out">${t('logout')}</button><button class="plain" data-user="sure">${t('deleteAccount')}</button></div>`}`;
const results = (q) => [...STR, ...Object.keys(window.ETFS)].filter((n) => `${n} ${STR.includes(n) ? [...window.WORDS[`s_${n}`], ...(window.WORDS[`n_${n}`] ?? []), MAKER[n]].join(' ') : window.ETFS[n].slice(1).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()));
const found = (q) => { const r = results(q); return r.length ? r.slice(0, 8).map((n) => `<li><a class="item" href="${link(n)}">${tile(n)}${names(n)}</a></li>`).join('') : `<li class="sub" style="padding:20px 4px">${t('noResult')}</li>`; };
const layer = $('#layer');
function openLayer(kind) {
  if (kind === 'account' && !user) kind = 'login';
  layer.className = kind === 'search' ? 'full' : '';
  layer.setAttribute('aria-label', t(kind === 'plan' ? 'rebalance' : kind));
  layer.innerHTML = kind === 'search' ? `<div class="row"><input type="search" id="q" placeholder="${t('searchHint')}" aria-label="${t('searchHint')}"><button class="icon" data-close aria-label="${t('close')}" style="font-size:22px">✕</button></div><ul id="found">${found('')}</ul>` : { settings, login, account, plan: planSheet }[kind]();
  if (!layer.open) layer.showModal();
}
const updown = () => store.get(`updown.${lang}`, null) ?? (lang === 'ko' ? 'red' : 'green');

const sideRow = (n) => `<div class="item"><a href="${link(n)}">${tile(n)}${names(n)}${STR.includes(n) ? '' : change(n)}</a>${heart(n)}</div>`;
function render(keep) {
  const [path, query = ''] = location.hash.slice(1).split('?');
  const [, l, page = 'home', id] = path.split('/');
  lang = l === 'en' ? 'en' : 'ko';
  const known = screens[page] && (page === 's' ? STR.includes(id) : page === 'e' ? id in window.ETFS : true);
  const name = known ? page : 'home';
  const opts = new URLSearchParams(query);
  if (!keep) {
    for (const [k, v] of opts) { if (k === 'period') period = v; if (k === 'detail') detail = v; if (k === 'tools') tools = v.split(',').filter(Boolean); if (k === 'compare') compared = v.split(',').filter(Boolean); if (k === 'every') { every = v; on = 'best'; } if (k === 'on') on = v; if (k === 'group') group = v; if (k === 'order') order = v; if (k === 'user') { user = v === '1' ? SAMPLE : null; watched = user ? store.get('watch', []) : []; } if (k === 'watch' && user) watched = v.split(',').filter(Boolean); }
  }
  setPlan();
  document.documentElement.lang = lang;
  document.documentElement.dataset.updown = updown();
  for (const f of clean) f(); clean = [];
  const scroll = scrollY;
  const focus = document.activeElement?.dataset ? { ...document.activeElement.dataset } : {};
  const { html, draw, title } = screens[name](id);
  document.title = `${title ?? t(name)} | ${t('brand')}`;
  const at = { s: 'strategies', e: 'etf' }[name] ?? name;
  const menu = (keys) => keys.map((k) => `<a href="#/${lang}/${k}" ${k === at ? 'aria-current="page"' : ''}>`).map((a, i) => [a, keys[i]]);
  $('#app').innerHTML = `<header class="top ${name === 's' || name === 'e' ? 'in' : ''}">${name === 's' || name === 'e' ? `<button class="icon back" data-back aria-label="${t('back')}">${I.back}</button>` : ''}<a class="logo" href="#/${lang}/home">${I.mark}<span>${t('brand')}</span></a>
   <nav class="menu" aria-label="${t('brand')}">${menu(['home', 'strategies', 'month', 'canary', 'etf', 'watch']).map(([a, k]) => `${a}${t(k)}</a>`).join('')}</nav>
   <div class="tools"><button class="find" data-open="search" aria-label="${t('search')}"><span class="icon" style="display:contents">${I.search.replace('<svg', '<svg width="20" height="20"')}</span><span>${t('searchHint')}</span></button><button class="icon" data-open="settings" aria-label="${t('settings')}">${I.gear}</button>${user ? `<button class="icon" data-open="account" aria-label="${t('account')}"><span class="face s">${user.name[0]}</span></button>` : `<button class="icon in" data-open="login" aria-label="${t('login')}">${I.person}<span>${t('login')}</span></button>`}</div></header>
   <div class="wrap"><main>${html}<footer class="foot">${name === 'canary' ? '' : `<span>${t('foot')}</span>`}<a href="https://equibles.com" target="_blank" rel="noopener">${t('credit')}</a>${name === 'e' ? '<a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView Lightweight Charts™ © 2025 TradingView, Inc.</a>' : ''}</footer></main>
   </div>
   <nav class="tabs" aria-label="${t('home')}">${menu(['home', 'strategies', 'month', 'canary', 'watch']).map(([a, k]) => `${a}${k === 'watch' ? I.heart : I[k]}<span>${t(k)}</span></a>`).join('')}</nav>`;
  draw?.();
  if (keep) { scrollTo(0, scroll); const [k, v] = Object.entries(focus)[0] ?? []; if (k) $$(`[data-${k}="${v}"]`).find((e) => !focus.value || e.dataset.value === focus.value)?.focus({ preventScroll: true }); } else if (opts.has('detail') && $('.pills')) scrollTo(0, $('.pills').closest('.panel').getBoundingClientRect().top + scrollY - 72); else scrollTo(0, 0);
  if (opts.get('open') && !keep) openLayer(opts.get('open'));
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-set],[data-heart],[data-compare],[data-tool],[data-open],[data-close],[data-back],[data-user],[data-pick]');
  if (e.target === layer) return layer.close();
  if (!b) { const row = e.target.closest('[data-go]'); if (row && !e.target.closest('a')) location.hash = row.dataset.go; else if (e.target.closest('dialog a')) layer.close(); return; }
  const { set, value, heart: h, compare, tool, open } = b.dataset;
  const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  if (open) return openLayer(open);
  if (b.dataset.user === 'sure') { layer.innerHTML = account(true); return; }
  if (b.dataset.user) {
    user = b.dataset.user === 'in' ? SAMPLE : null;
    if (b.dataset.user === 'delete') store.set('watch', []);
    watched = user ? store.get('watch', []) : [];
    // The heart pressed before signing in is saved right after
    if (user && pending && !watched.includes(pending)) { watched = [...watched, pending]; store.set('watch', watched); }
    pending = '';
    layer.close(); return render(true);
  }
  if ('close' in b.dataset) return layer.close();
  if ('back' in b.dataset) return history.length > 1 ? history.back() : (location.hash = `#/${lang}/home`);
  if (set === 'lang') { const to = value; store.set('lang', to); if (to !== lang) { history.replaceState(null, '', location.hash.replace(/^#\/(ko|en)?/, `#/${to}`)); render(true); openLayer('settings'); } return; }
  if (h && !user) { pending = h; return openLayer('login'); }
  if (h) { watched = flip(watched, h); store.set('watch', watched); }
  // Four lines at most: a fourth to compare replaces the first
  if (compare) compared = flip(compared, compare).slice(-3);
  if (tool) tools = flip(tools, tool);
  if (b.dataset.pick) { every = b.dataset.pick[0] === 'w' ? 'week' : 'month'; on = b.dataset.pick.slice(1); }
  if (set === 'every' && value !== every) { every = value; on = 'best'; }
  if (set === 'on') on = value;
  if (set === 'period') period = value; if (set === 'order') order = value; if (set === 'group') group = value; if (set === 'detail') detail = value; if (set === 'unit') unit = value;
  if (set === 'updown') store.set(`updown.${lang}`, value);
  render(true);
  if (set === 'updown') openLayer('settings');
  if (layer.open && (set === 'every' || set === 'on')) { openLayer('plan'); $(`dialog [data-set="${set}"][data-value="${value}"]`)?.focus(); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') $('#found').innerHTML = found(e.target.value); });
document.addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.closest('input') && !layer.open) { e.preventDefault(); openLayer('search'); } });
layer.addEventListener('close', () => { pending = ''; });
addEventListener('hashchange', () => { layer.close(); render(); });
let wide = innerWidth;
addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; render(true); } });
if (!/^#\/(ko|en)\//.test(location.hash)) history.replaceState(null, '', `#/${store.get('lang', null) ?? (navigator.language.startsWith('ko') ? 'ko' : 'en')}/home`);
render();
