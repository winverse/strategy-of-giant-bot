// Works out what each strategy would have bought on every trading day, with the
// server's own scoring and allocation rules, so the design prototype can try any
// rebalancing day. Strategies the server does not have yet follow the published
// rules written here. Writes docs/design/plans.js.
// usage: bun scripts/design/build-plans.ts <rows.jsonl> <last date> <unemployment.csv>
// rows.jsonl: `select row_to_json(t) from "Tickers" t` on a verify-giants-api run,
// plus the same shape for the ETFs only the new strategies need
// unemployment.csv: date,value from mid-2018 or earlier, Equibles
// `GET /v1/economic/series/UNRATE/observations`, oldest first
import { readFileSync, writeFileSync } from 'node:fs';
import { toAllocationView } from '../../apps/server/src/strategy/allocation/view';
import {
  averageMonths,
  momentumMonths,
} from '../../apps/server/src/strategy/momentum/month-end';
import {
  momentumScore,
  momentumWeights,
  toOutline,
} from '../../apps/server/src/strategy/momentum/score';
import type { Strategy } from '../../apps/server/src/strategy/strategy.types';
import { tickersByStrategy } from '../../apps/server/src/strategy/tickers';

const [file, last, jobs] = process.argv.slice(2);
if (!jobs)
  throw new Error(
    'usage: build-plans.ts <rows.jsonl> <last date> <unemployment.csv>',
  );
const FROM = '2020-11-02';
const CANDLES_FROM = '2023-12-01';
type Row = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjustedClose: number;
};

const prices = new Map<string, Row[]>(
  readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
    .map(({ ticker, raw }) => [
      ticker,
      raw
        .filter((r: Row) => r.date <= last)
        .sort((a: Row, b: Row) => a.date.localeCompare(b.date)),
    ]),
);
const strategies: Strategy[] = ['HAA', 'DAA', 'VAA', 'GTAA'];
const calendar = [
  ...new Set([...prices.values()].flatMap((rows) => rows.map((r) => r.date))),
].sort();
const isMonthEnd = (date: string) => {
  const next = calendar[calendar.indexOf(date) + 1];
  return next !== undefined && next.slice(0, 7) !== date.slice(0, 7);
};

// The same day `months` earlier; a month's last trading day goes with month-ends,
// which is the server's monthly rule
const lookBack = (date: string, months: number, end: boolean) => {
  const [y, m, d] = date.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 - months, 1));
  const size = new Date(Date.UTC(y, m - months, 0)).getUTCDate();
  first.setUTCDate(end ? size : Math.min(d, size));
  return first.toISOString().slice(0, 10);
};
const onOrBefore = (rows: Row[], date: string) => {
  let lo = 0;
  let hi = rows.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (rows[mid].date <= date) lo = mid;
    else hi = mid - 1;
  }
  if (rows[lo].date > date) throw new Error(`no price on or before ${date}`);
  return rows[lo];
};

const signal = (strategy: Strategy, date: string) => {
  const end = isMonthEnd(date);
  const months = strategy === 'GTAA' ? averageMonths : momentumMonths;
  const summary = Object.entries(tickersByStrategy[strategy]).map(
    ([group, tickers]) => ({
      group,
      tickers: tickers.map((name) => {
        const rows = prices.get(name) ?? [];
        const closes = months.map((n) =>
          n ? onOrBefore(rows, lookBack(date, n, end)) : onOrBefore(rows, date),
        );
        if (strategy === 'GTAA') {
          const mean =
            closes.reduce((a, r) => a + r.adjustedClose, 0) / closes.length;
          return {
            name,
            outline: [],
            momentumScore:
              Number(
                ((closes[0].adjustedClose / mean) * 100 - 100).toFixed(6),
              ) || 0,
          };
        }
        // biome-ignore lint/suspicious/noExplicitAny: only date and adjustedClose are read
        const outline = toOutline(closes as any, momentumWeights[strategy]);
        return { name, outline, momentumScore: momentumScore(outline) };
      }),
    }),
  );
  // biome-ignore lint/suspicious/noExplicitAny: outline is not read by the rules
  const view = toAllocationView(strategy, summary as any);
  return [
    view.mode,
    view.holdings.map((h) => [h.name, h.ratio, h.defenseRatio]),
    summary.flatMap((g) =>
      g.tickers.map((x) => Number(x.momentumScore.toFixed(2))),
    ),
  ];
};

// The published strategies the server does not run yet
type Pick = [string, number, number];
type Signal = [string, Pick[], (number | null)[]];
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const at = (n: string, date: string, months: number) =>
  onOrBefore(
    prices.get(n) ?? [],
    months ? lookBack(date, months, isMonthEnd(date)) : date,
  ).adjustedClose;
const change = (n: string, date: string, months: number) =>
  (at(n, date, 0) / at(n, date, months) - 1) * 100;
// Percent above the average of this month's price and the 12 before it
const overYear = (n: string, date: string) =>
  (at(n, date, 0) / mean(Array.from({ length: 13 }, (_, k) => at(n, date, k))) -
    1) *
  100;
const weighted = (n: string, date: string) =>
  12 * change(n, date, 1) +
  4 * change(n, date, 3) +
  2 * change(n, date, 6) +
  change(n, date, 12);
const average200 = (date: string) => {
  const rows = prices.get('SPY') ?? [];
  const to = rows.indexOf(onOrBefore(rows, date));
  return [
    rows[to].close,
    mean(rows.slice(to - 199, to + 1).map((r) => r.close)),
  ];
};
const over200 = (date: string) => {
  const [close, average] = average200(date);
  return (close / average - 1) * 100;
};
// Unemployment against its own 12-month average, in points. A month's figure
// comes out early the next month, so it counts from the 10th. Blank months are skipped
const unemployment = readFileSync(jobs, 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((line) => line.split(','))
  .filter(([, v]) => v !== '')
  .map(([d, v]) => ({
    d,
    out: `${new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 10)).toISOString().slice(0, 10)}`,
    v: Number(v),
  }));
const overJobs = (date: string) => {
  const known = unemployment
    .filter((r) => r.out <= date)
    .slice(-12)
    .map((r) => r.v);
  if (known.length < 12) throw new Error(`no unemployment average on ${date}`);
  return known[11] - mean(known);
};
// Best first; the earlier name wins a tie
const rank = (names: string[], score: (n: string) => number) =>
  names.map((n) => [n, score(n)] as const).sort((a, b) => b[1] - a[1]);
const merge = (picks: Pick[]) => {
  const sum = new Map<string, Pick>();
  for (const [n, r, d] of picks)
    sum.set(n, [n, (sum.get(n)?.[1] ?? 0) + r, (sum.get(n)?.[2] ?? 0) + d]);
  return [...sum.values()].map(
    ([n, r, d]) => [n, Number(r.toFixed(4)), Number(d.toFixed(4))] as Pick,
  );
};
const RISKY = [
  'SPY',
  'QQQ',
  'IWM',
  'VGK',
  'EWJ',
  'VWO',
  'VNQ',
  'DBC',
  'GLD',
  'TLT',
  'HYG',
  'LQD',
];
const SAFE = ['TIP', 'DBC', 'BIL', 'IEF', 'TLT', 'LQD', 'BND'];
const CANARY = ['SPY', 'VWO', 'VEA', 'BND'];
const bold = (offense: string[], top: number) => ({
  groups: { canary: CANARY, offense, defense: SAFE },
  signal(date: string): Signal {
    const birds = CANARY.map((n) => weighted(n, date));
    const attack = birds.every((v) => v > 0);
    const by = (n: string) => overYear(n, date);
    const floor = by('BIL');
    const picks = attack
      ? rank(offense, by)
          .slice(0, top)
          .map(([n]) => [n, 100 / top, 0] as Pick)
      : rank(SAFE, by)
          .slice(0, 3)
          .map(([n, v]) => [v < floor ? 'BIL' : n, 100 / 3, 100 / 3] as Pick);
    return [
      attack ? 'offense' : 'defense',
      merge(picks),
      [...birds, ...offense.map(by), ...SAFE.map(by)],
    ];
  },
});
const published: Record<
  string,
  { groups: Record<string, string[]>; signal: (date: string) => Signal }
> = {
  // Antonacci: S&P 500 against T-bills, then US against the rest, over 12 months
  GEM: {
    groups: { canary: ['SPY'], offense: ['SPY', 'VEU'], defense: ['AGG'] },
    signal(date) {
      const [us, world] = ['SPY', 'VEU'].map((n) => change(n, date, 12));
      const edge = us - change('BIL', date, 12);
      const pick: Pick =
        edge > 0 ? [us >= world ? 'SPY' : 'VEU', 100, 0] : ['AGG', 100, 100];
      return [
        edge > 0 ? 'offense' : 'defense',
        [pick],
        [edge, us, world, null],
      ];
    },
  },
  // Hanly: the average of 1, 3 and 6 months; the last month picks the shelter
  ADM: {
    groups: { offense: ['SPY', 'SCZ'], defense: ['TLT', 'TIP'] },
    signal(date) {
      const score = (n: string) =>
        mean([1, 3, 6].map((m) => change(n, date, m)));
      const last = (n: string) => change(n, date, 1);
      const [top, points] = rank(['SPY', 'SCZ'], score)[0];
      const pick: Pick =
        points > 0
          ? [top, 100, 0]
          : [rank(['TLT', 'TIP'], last)[0][0], 100, 100];
      return [
        points > 0 ? 'offense' : 'defense',
        [pick],
        [score('SPY'), score('SCZ'), last('TLT'), last('TIP')],
      ];
    },
  },
  // Keller and Keuning, PAA2: a sixth goes to IEF for each of 12 at or below its average
  PAA: {
    groups: {
      offense: RISKY.map((n) => (n === 'DBC' ? 'GSG' : n)),
      defense: ['IEF'],
    },
    signal(date) {
      const names = this.groups.offense;
      const by = (n: string) => overYear(n, date);
      const good = rank(names, by).filter(([, v]) => v > 0);
      const safe = Math.min(1, (names.length - good.length) / 6) * 100;
      const top = safe < 100 ? good.slice(0, 6) : [];
      const picks = top.map(([n]) => [n, (100 - safe) / top.length, 0] as Pick);
      if (safe) picks.push(['IEF', safe, safe]);
      return [
        safe === 100 ? 'defense' : safe ? 'mixed' : 'offense',
        merge(picks),
        [...names.map(by), null],
      ];
    },
  },
  'BAA-G4': bold(['QQQ', 'VWO', 'VEA', 'BND'], 1),
  'BAA-G12': bold(RISKY, 6),
  // Keller: only a quarter moves, and only when jobs and the market both weaken
  LAA: {
    groups: {
      canary: ['UE', 'SPY'],
      offense: ['IWD', 'GLD', 'IEF', 'QQQ'],
      defense: ['SHY'],
    },
    signal(date) {
      const [ue, spy] = [overJobs(date), over200(date)];
      const out = ue > 0 && spy < 0;
      const keep: Pick[] = ['IWD', 'GLD', 'IEF'].map((n) => [n, 25, 0]);
      return [
        out ? 'mixed' : 'offense',
        [...keep, out ? ['SHY', 25, 25] : ['QQQ', 25, 0]],
        [ue, spy, null, null, null, null, null],
      ];
    },
  },
  MA200: {
    groups: { canary: ['SPY'], offense: ['SPY'], defense: ['BIL'] },
    signal(date) {
      const over = over200(date);
      return [
        over > 0 ? 'offense' : 'defense',
        [over > 0 ? ['SPY', 100, 0] : ['BIL', 100, 100]],
        [over, null, null],
      ];
    },
  },
};
// Fixed weights, put back on the last trading day of each year
const fixed: Record<string, Pick[]> = {
  AW: [
    ['VTI', 30, 0],
    ['TLT', 40, 0],
    ['IEF', 15, 0],
    ['GLD', 7.5, 0],
    ['DBC', 7.5, 0],
  ],
  PP: [
    ['VTI', 25, 0],
    ['TLT', 25, 0],
    ['BIL', 25, 0],
    ['GLD', 25, 0],
  ],
  GB: [
    ['VTI', 20, 0],
    ['IWN', 20, 0],
    ['TLT', 20, 0],
    ['SHY', 20, 0],
    ['GLD', 20, 0],
  ],
  BUF: [
    ['SPY', 90, 0],
    ['SHY', 10, 0],
  ],
};

const dates = calendar.filter((date) => date >= FROM);
const listed = (groups: Record<string, string[]>) =>
  Object.entries(groups).flatMap(([g, names]) => names.map((n) => [n, g]));
const groups = {
  ...Object.fromEntries(
    strategies.map((s) => [s, listed(tickersByStrategy[s])]),
  ),
  ...Object.fromEntries(
    Object.entries(published).map(([s, p]) => [s, listed(p.groups)]),
  ),
  ...Object.fromEntries(
    Object.entries(fixed).map(([s, h]) => [s, h.map(([n]) => [n, 'hold'])]),
  ),
};
const bought = [
  ...new Set(Object.values(groups).flatMap((g) => g.map(([n]) => n))),
].filter((n) => n !== 'UE');
const short = ([mode, picks, points]: Signal) => [
  mode,
  picks,
  points.map((v) => (v === null ? null : Number(v.toFixed(2)))),
];
// What the signals chart shows beside its line: SPY and its average by day,
// unemployment and its average by month
const known = unemployment.filter((r) => r.out <= last);
const market = {
  spy: dates.map((d) => average200(d).map((v) => Number(v.toFixed(2)))),
  jobs: known
    .map((r, i) => [
      r.d,
      r.v,
      Number(
        mean(known.slice(Math.max(0, i - 11), i + 1).map((x) => x.v)).toFixed(
          2,
        ),
      ),
    ])
    .slice(-24),
};
const plans = {
  market,
  dates,
  groups,
  fixed,
  closes: Object.fromEntries(
    bought.map((n) => [
      n,
      dates.map((d) =>
        Number(onOrBefore(prices.get(n) ?? [], d).adjustedClose.toPrecision(7)),
      ),
    ]),
  ),
  signals: {
    ...Object.fromEntries(
      strategies.map((s) => [s, dates.map((d) => signal(s, d))]),
    ),
    ...Object.fromEntries(
      Object.entries(published).map(([s, p]) => [
        s,
        dates.map((d) => short(p.signal(d))),
      ]),
    ),
  },
  candles: Object.fromEntries(
    bought
      .filter(
        (n) =>
          !strategies.some((s) => groups[s].some(([x]: string[]) => x === n)),
      )
      .map((n) => [
        n,
        (prices.get(n) ?? [])
          .filter((r) => r.date >= CANDLES_FROM)
          .map((r) => [r.date, r.open, r.high, r.low, r.close, r.volume]),
      ]),
  ),
};
writeFileSync(
  new URL('../../docs/design/plans.js', import.meta.url),
  `window.PLANS=${JSON.stringify(plans)}`,
);
console.log(
  dates.length,
  'days',
  bought.length,
  'ETFs',
  Object.keys(groups).length,
  'strategies',
);
