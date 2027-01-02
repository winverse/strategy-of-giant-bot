import { addDay, keysOf, nextRebalance, toTime } from '#plan/calendar';
import {
  crossingName,
  fixedNames,
  isFixed,
  planTickers,
  signalNames,
  watchedOf,
  weightsOf,
} from '#plan/catalog';
import { crossingOf } from '#plan/crossing';
import type {
  CrossingName,
  Every,
  Gauge,
  Holding,
  KoreaPlans,
  PlanName,
  PlanRecord,
  Plans,
  PlanView,
  Signal,
  SignalName,
} from '#plan/plan.types';
import { alignTo, joinAll, joinsOf, koreaNames, toKorea } from '#plan/korea';
import type { Readings } from '#plan/readings';
import { rules } from '#plan/signals';
import { createSimulator, nextCloses } from '#plan/simulate';
import type { KoreaClose } from '#price/korea.client';

// What the strategies are bought with
type Market = {
  simulator: ReturnType<typeof createSimulator>;
  toOwn: (holdings: Holding[]) => Holding[];
};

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

// The same day a month earlier. The 31st of a short month sorts after its last
// day, which is all a comparison needs
export const monthBefore = (date: string) => {
  const [year, month, day] = date.split('-');
  return month === '01'
    ? `${Number(year) - 1}-12-${day}`
    : `${year}-${String(Number(month) - 1).padStart(2, '0')}-${day}`;
};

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

  const own = Object.fromEntries(
    signalNames.map((name) => [
      name,
      days.map((date) => rules[name](read, date)),
    ]),
  ) as Record<SignalName, Signal[]>;
  const crossing = crossingOf(
    days.map((_, day) =>
      round(
        signalNames
          .flatMap((name) => own[name][day].holdings)
          .reduce((sum, { defenseRatio }) => sum + defenseRatio, 0) /
          signalNames.length,
      ),
    ),
  );
  const signals: Record<SignalName | CrossingName, Signal[]> = {
    ...own,
    [crossingName]: crossing,
  };
  // What the crossing had in stocks on average, for a fixed mix beside it. A
  // day's return belongs to the signal of two closes before
  const inStocks = Math.round(
    dates
      .slice(1)
      .map((_, i) => crossing[Math.max(0, start + i - 1)])
      .flatMap(({ holdings }) => holdings)
      .reduce((sum, { ratio, defenseRatio }) => sum + ratio - defenseRatio, 0) /
      (dates.length - 1),
  );
  const still = `SPY ${inStocks}/BIL ${100 - inStocks}`;
  const weights = Object.fromEntries(
    Object.entries({
      ...weightsOf,
      SPY: [['SPY', 100]] as [string, number][],
      [still]: [
        ['SPY', inStocks],
        ['BIL', 100 - inStocks],
      ] as [string, number][],
    }).map(([name, rows]) => [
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
  const heldOn = (name: string, day: number) =>
    name in weights
      ? weights[name]
      : signals[name as SignalName | CrossingName][day].holdings;
  const home: Market = {
    simulator: createSimulator({ days, start, closes }, heldOn),
    toOwn: (holdings) => holdings,
  };

  // The eleven signals are known only after a close, so this one trades at the
  // next. The others trade at the close they read, as they were published
  const nextClose: Market = {
    ...home,
    simulator: createSimulator(
      {
        days,
        start,
        closes,
        fills: nextCloses(closes),
      },
      heldOn,
    ),
  };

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

  const view = (
    { simulator, toOwn }: Market,
    name: PlanName,
    every: Every,
    on: Plans['on'],
  ): PlanView => {
    const recordOf = (day: number) => {
      const own = record(name, day);
      return { ...own, holdings: toOwn(own.holdings) };
    };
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
    const now = recordOf(run.last);
    const same = mixOf(now.holdings);
    const before = run.days.findLast(
      (day) => mixOf(recordOf(day).holdings) !== same,
    );
    const signalBefore = run.days.findLast((day) => day < run.last);
    const keys = fixed
      ? ['y']
      : every === 'day'
        ? [simulator.best(name, 'month'), simulator.best(name, 'week'), 'd']
        : keysOf[every];
    const years = (toTime(asOf) - toTime(dates[0])) / YEAR;

    return {
      name,
      kind: fixed ? 'fixed' : name === crossingName ? 'daily' : 'signal',
      plan,
      rankPlan,
      line: run.line.map((value) => round(value, 4)),
      rankLine: ranked.line.map((value) => round(value, 4)),
      movesPerYear: round(run.moves / years, 1),
      next: nextRebalance(plan, asOf),
      now,
      previous: before === undefined ? null : recordOf(before),
      before: signalBefore === undefined ? null : recordOf(signalBefore),
      monthAgo: recordOf(
        run.days.findLast((day) => days[day] <= monthBefore(asOf)) ??
          run.days[0],
      ).holdings,
      ranked: recordOf(ranked.last),
      months: monthEnds.slice(-historyMonths).map((to) => {
        // Held at the month's end, before any trade at that close
        const latest = to === dates.length - 1;
        const day =
          run.days.findLast((i) => {
            const done = simulator.doneBy(i) ?? days.length;
            return latest ? done <= start + to : done < start + to;
          }) ?? run.days[0];
        return {
          ...recordOf(day),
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

  const benchmarkOf = ({ simulator }: Market) =>
    simulator.run('60/40', 'y').line.map((value) => round(value, 4));

  // Percent of a strategy that stands in defense after each day's close
  const asideOf = ({ name, plan }: PlanView) => {
    const trades = home.simulator.run(name, plan).days;
    let next = trades.findLastIndex((day) => day <= start) + 1;
    let day = trades[Math.max(0, next - 1)];
    return dates.map((_, i) => {
      if (trades[next] === start + i) {
        day = trades[next];
        next += 1;
      }
      return signals[name as SignalName][day].holdings.reduce(
        (sum, { defenseRatio }) => sum + defenseRatio,
        0,
      );
    });
  };

  const plans = (every: Every, on: Plans['on']): Plans => {
    const strategies = [
      ...[...signalNames, ...fixedNames].map((name) =>
        view(home, name, every, on),
      ),
      {
        ...view(nextClose, crossingName, 'day', 'best'),
        peers: ['SPY', still].map((name) => ({
          name,
          line: home.simulator
            .run(name, 'y')
            .line.map((value) => round(value, 4)),
        })),
      },
    ];
    const aside = strategies
      .filter(({ kind }) => kind === 'signal')
      .map(asideOf);

    return {
      every,
      on,
      asOf,
      dates,
      benchmark: benchmarkOf(home),
      stepAside: dates.map((_, i) =>
        round(aside.reduce((sum, line) => sum + line[i], 0) / aside.length),
      ),
      strategies,
    };
  };

  // The same signals, bought with ETFs listed in Korea
  const korea = (prices: Map<string, KoreaClose[]>) => {
    const { pricesTo, ...own } = alignTo(days, joinAll(prices));
    const market: Market = {
      simulator: createSimulator({ days, start, ...own }, (...args) =>
        toKorea(heldOn(...args)),
      ),
      toOwn: toKorea,
    };

    return (every: Every, on: Plans['on']): KoreaPlans => ({
      every,
      on,
      asOf,
      pricesTo,
      dates,
      benchmark: benchmarkOf(market),
      strategies: koreaNames.map(([name, source]) => ({
        ...view(market, source, every, on),
        name,
        joins: joinsOf(source, prices),
      })),
    });
  };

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
      // Before rounding, which could put a value on the threshold
      const sides = rows.map(([, value, threshold]) =>
        risky === 'above' ? value > threshold : value <= threshold,
      );
      const isRisky = sides[sides.length - 1];
      const other = sides.lastIndexOf(!isRisky);
      return {
        id,
        usedBy,
        risky,
        isRisky,
        since: other < 0 ? null : rows[other + 1][0],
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

  return { asOf, plans, korea, gauges };
};

export type Book = ReturnType<typeof createBook>;
