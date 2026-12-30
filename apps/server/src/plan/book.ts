import { addDay, keysOf, nextRebalance, toTime } from '#plan/calendar';
import {
  fixedNames,
  isFixed,
  planTickers,
  signalNames,
  watchedOf,
  weightsOf,
} from '#plan/catalog';
import type {
  Every,
  Gauge,
  Holding,
  PlanName,
  PlanRecord,
  Plans,
  PlanView,
  Signal,
  SignalName,
} from '#plan/plan.types';
import type { Readings } from '#plan/readings';
import { rules } from '#plan/signals';
import { createSimulator } from '#plan/simulate';

const YEAR = 31_557_600_000;
const historyMonths = 24;
const round = (value: number, digits = 2) => Number(value.toFixed(digits));
// Never turns a score just off zero into zero, where it would read as the other side
const exact = (value: number) => Number(value.toPrecision(8));
// The same for the same mix in any order
const mixOf = (holdings: Holding[]) =>
  holdings
    .map(({ name, ratio }) => `${name} ${ratio}`)
    .sort()
    .join();

// Returns cover five finished years and the current one
export const startOf = (calendar: string[]) => {
  const last = calendar[calendar.length - 1];
  const before = `${Number(last.slice(0, 4)) - 5}-01-01`;
  const start = calendar.findLastIndex((date) => date < before);
  if (start < 0) throw new Error(`prices do not reach back before ${before}`);
  return start;
};

// Every strategy's signal on every trading day. Built once for a day's prices;
// any rebalancing plan is then a walk over it
export const createBook = (read: Readings) => {
  const firstDay = startOf(read.calendar);
  // A plan's trade before the start can be a month and a few closed days back
  const from = addDay(read.calendar[firstDay], -45);
  const days = read.calendar.filter((date) => date >= from);
  const start = days.indexOf(read.calendar[firstDay]);
  const dates = days.slice(start);
  const asOf = days[days.length - 1];

  const signals = Object.fromEntries(
    signalNames.map((name) => [
      name,
      days.map((date) => rules[name](read, date)),
    ]),
  ) as Record<SignalName, Signal[]>;
  const weights = Object.fromEntries(
    Object.entries(weightsOf).map(([name, rows]) => [
      name,
      rows.map(
        ([ticker, ratio]): Holding => ({
          name: ticker,
          ratio,
          defenseRatio: 0,
        }),
      ),
    ]),
  );
  const closes = Object.fromEntries(
    planTickers.map((ticker) => [
      ticker,
      days.map((date) => read.close(ticker, date)),
    ]),
  );
  const simulator = createSimulator({ days, start, closes }, (name, day) =>
    name in weights ? weights[name] : signals[name as SignalName][day].holdings,
  );

  const record = (name: PlanName, day: number): PlanRecord => {
    if (isFixed(name)) {
      return {
        date: days[day],
        mode: 'hold',
        holdings: weights[name],
        watched: weights[name].map((holding) => ({
          name: holding.name,
          group: 'hold',
          score: null,
        })),
      };
    }

    const { mode, holdings, scores } = signals[name][day];
    return {
      date: days[day],
      mode,
      holdings,
      watched: watchedOf(name).map((ticker, i) => ({
        ...ticker,
        score: scores[i] === null ? null : exact(scores[i]),
      })),
    };
  };

  const monthEnds = dates.flatMap((date, i) =>
    dates[i + 1]?.slice(0, 7) === date.slice(0, 7) ? [] : [i],
  );

  const view = (name: PlanName, every: Every, on: Plans['on']): PlanView => {
    const fixed = isFixed(name);
    const picked = `${every[0]}${on}`;
    const plan = fixed
      ? 'y'
      : every === 'day'
        ? 'd'
        : on === 'best'
          ? simulator.best(name, every)
          : picked;
    // Ranks put every strategy on the same day, or they would rank the luck of
    // each one's best day
    const rankPlan = fixed
      ? 'y'
      : every === 'day'
        ? 'd'
        : on === 'best'
          ? { month: 'm31', week: 'w5' }[every]
          : picked;
    const run = simulator.run(name, plan);
    const ranked = simulator.run(name, rankPlan);
    const now = record(name, run.last);
    const same = mixOf(now.holdings);
    const before = run.days.findLast(
      (day) => mixOf(record(name, day).holdings) !== same,
    );
    const keys = fixed
      ? ['y']
      : every === 'day'
        ? [simulator.best(name, 'month'), simulator.best(name, 'week'), 'd']
        : keysOf[every];
    const years = (toTime(asOf) - toTime(dates[0])) / YEAR;

    return {
      name,
      kind: fixed ? 'fixed' : 'signal',
      plan,
      rankPlan,
      line: run.line.map((value) => round(value, 4)),
      rankLine: ranked.line.map((value) => round(value, 4)),
      movesPerYear: round(run.moves / years, 1),
      next: nextRebalance(plan, asOf),
      now,
      previous: before === undefined ? null : record(name, before),
      ranked: record(name, ranked.last),
      months: monthEnds.slice(-historyMonths).map((to) => {
        // Held at the month's end, before any trade at that close
        const latest = to === dates.length - 1;
        const day =
          run.days.findLast((i) =>
            latest ? i <= start + to : i < start + to,
          ) ?? run.days[0];
        return {
          ...record(name, day),
          month: dates[to].slice(0, 7),
          from: monthEnds[monthEnds.indexOf(to) - 1] ?? 0,
          to,
        };
      }),
      finals: Object.fromEntries(
        keys.map((key) => [key, round(simulator.finalOf(name, key), 4)]),
      ),
    };
  };

  const plans = (every: Every, on: Plans['on']): Plans => ({
    every,
    on,
    asOf,
    dates,
    benchmark: simulator.run('60/40', 'y').line.map((value) => round(value, 4)),
    strategies: [...signalNames, ...fixedNames].map((name) =>
      view(name, every, on),
    ),
  });

  // The figures the strategies decide by, over two years, each beside the
  // threshold that turns it
  const gauges = (): Gauge[] => {
    const back = monthEnds.at(-historyMonths - 1) ?? 0;
    const recent = days.slice(start + back);
    const score = (name: SignalName, ticker: string, group: string) => {
      const at = watchedOf(name).findIndex(
        (x) => x.name === ticker && x.group === group,
      );
      return recent.map((date, i): [string, number, number] => [
        date,
        signals[name][start + back + i].scores[at] ?? 0,
        0,
      ]);
    };
    const gauge = (
      id: Gauge['id'],
      usedBy: SignalName[],
      rows: Gauge['rows'],
      risky: Gauge['risky'] = 'below',
    ): Gauge => {
      const [, value, threshold] = rows[rows.length - 1];
      return {
        id,
        usedBy,
        risky,
        isRisky: risky === 'above' ? value > threshold : value <= threshold,
        rows: rows.map(([date, ...pair]) => [
          date,
          round(pair[0]),
          round(pair[1]),
        ]),
      };
    };

    return [
      gauge(
        'jobs',
        ['LAA'],
        read
          .unemployment(asOf)
          .slice(-historyMonths)
          .map(([date, value, average]) => [date, value, average]),
        'above',
      ),
      gauge(
        'spy',
        ['LAA', 'MA200'],
        recent.map((date) => {
          const [close, average] = read.average200('SPY', date);
          return [date, close, average];
        }),
      ),
      gauge('edge', ['GEM'], score('GEM', 'SPY', 'canary')),
      gauge('TIP', ['HAA'], score('HAA', 'TIP', 'canary')),
      gauge('BND', ['DAA', 'BAA-G4', 'BAA-G12'], score('DAA', 'BND', 'canary')),
      gauge(
        'VWO',
        ['DAA', 'VAA', 'BAA-G4', 'BAA-G12'],
        score('DAA', 'VWO', 'canary'),
      ),
    ];
  };

  return { asOf, plans, gauges };
};

export type Book = ReturnType<typeof createBook>;
