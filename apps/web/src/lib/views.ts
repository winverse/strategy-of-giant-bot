import 'server-only';
import type {
  Candle,
  Gauge,
  Holding,
  KoreaPlans,
  Plans,
  PlanView,
  Quote,
  Takes,
  Watched,
} from '@/lib/api';
import { fallsAfter, isCareful } from '@/lib/caution';
import { returnOf, startOf } from '@/lib/series';
import {
  baseOf,
  birdsOf,
  branchesOf,
  defenseOf,
  measureOf,
  MIX,
  type Measure,
} from '@/lib/strategies';
import { toToday } from '@/lib/today';

// What each screen needs of the plans, and nothing more: all of it goes to the
// browser. Pure, on the Next server

const round = (line: number[]) => line.map((value) => Number(value.toFixed(3)));
// Plans of either market
type AnyPlans = Omit<Plans, 'stepAside'> & Partial<KoreaPlans>;
const signalsOf = ({ strategies }: AnyPlans) =>
  strategies.filter(({ kind }) => kind === 'signal');
const heldIn = (holdings: Holding[], name: string) =>
  holdings
    .filter((x) => x.name === name)
    .reduce((sum, { ratio }) => sum + ratio, 0);

const mixHoldings = [
  { name: 'SPY', ratio: 60 },
  { name: 'AGG', ratio: 40 },
];
const koreaMixHoldings = [
  { name: '360750', ratio: 60 },
  { name: '0085P0', ratio: 40 },
];

export type RankRow = {
  name: string;
  kind: PlanView['kind'] | 'benchmark';
  plan: string;
  line: number[];
  holdings: Pick<Holding, 'name' | 'ratio'>[];
};
export const toRanking = (plans: AnyPlans) => {
  const rows: RankRow[] = plans.strategies.map((s) => ({
    name: s.name,
    kind: s.kind,
    plan: s.rankPlan,
    line: round(s.rankLine),
    holdings: s.ranked.holdings,
  }));
  return {
    asOf: plans.asOf,
    // Korea only
    pricesTo: plans.pricesTo,
    dates: plans.dates,
    // Why a strategy's own page shows another return than its rank
    differs: plans.on === 'best' && plans.every !== 'day',
    rankDay: signalsOf(plans)[0].rankPlan,
    rows,
    benchmark: {
      name: MIX,
      kind: 'benchmark',
      plan: 'y',
      line: round(plans.benchmark),
      holdings: plans.pricesTo ? koreaMixHoldings : mixHoldings,
    } satisfies RankRow,
  };
};
export type Ranking = ReturnType<typeof toRanking>;

export const toHome = (plans: Plans, quotes: Quote[], takes: Takes) => {
  const { strategies } = plans;
  const held = new Map<string, number>();
  for (const { now } of strategies)
    for (const { name, ratio } of now.holdings)
      held.set(name, (held.get(name) ?? 0) + ratio);
  const quoteOf = (name: string) => {
    const quote = quotes.find((x) => x.name === name);
    if (!quote) throw new Error(`no quote for ${name}`);
    return quote;
  };

  return {
    ranking: toRanking(plans),
    today: toToday(plans),
    // Nothing until a model has written about this close
    why: takes.date === plans.asOf ? takes.takes[0] : undefined,
    strip: ['SPY', 'QQQ', 'VEA', 'TLT', 'GLD'].map((name) => {
      const quote = quoteOf(name);
      return { ...quote, recent: quote.recent.slice(-60) };
    }),
    careful: isCareful(plans.stepAside[plans.stepAside.length - 1]),
    leaving: Object.fromEntries(
      signalsOf(plans).map((s) => [s.name, defenseOf(s.now.holdings)]),
    ),
    mostHeld: [...held]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name]) => {
        const { price, change } = quoteOf(name);
        return { name, price, change };
      }),
  };
};
export type HomeView = ReturnType<typeof toHome>;

export const toStrategy = (plans: AnyPlans, name: string) => {
  const own = plans.strategies.find((s) => s.name === name);
  if (!own) return null;

  return {
    dates: plans.dates,
    pricesTo: plans.pricesTo,
    every: plans.every,
    name,
    fixed: own.kind === 'fixed',
    own: own.kind === 'own',
    // Our own opens beside just holding stocks, and beside its average mix
    peers: own.peers ? ['SP500', ...own.peers.map(({ name }) => name)] : [],
    // Korea only
    joins: own.joins ?? [],
    plan: own.plan,
    next: own.next,
    line: round(own.line),
    now: own.now,
    birds: birdsOf(baseOf(name), own.now.watched).map((bird) => ({
      ...bird,
      measure: measureOf(baseOf(name), bird),
    })),
    branches: branchesOf(baseOf(name), own.now).map((branch) => ({
      ...branch,
      options: branch.options.map((option) => ({
        ...option,
        measure: measureOf(baseOf(name), option),
      })),
    })),
    months: own.months
      .slice(-12)
      .reverse()
      .map(({ month, from, to, holdings }) => ({
        month,
        holdings,
        value: returnOf(own.line, from, to),
      })),
    finals: own.finals,
    movesPerYear: own.movesPerYear,
    tradedPerYear: own.tradedPerYear,
    others: [
      ...(own.peers ?? []).map((peer) => ({
        name: peer.name,
        line: round(peer.line),
      })),
      { name: MIX, line: round(plans.benchmark) },
      ...plans.strategies
        .filter((s) => s.name !== name)
        .map((s) => ({ name: s.name, line: round(s.line) })),
    ],
  };
};
export type StrategyView = NonNullable<ReturnType<typeof toStrategy>>;

export const toMonth = (plans: Plans) => {
  const from = startOf(plans.dates, 'p1m');
  return {
    asOf: plans.asOf,
    rows: plans.strategies.map((s) => ({
      name: s.name,
      fixed: s.kind === 'fixed',
      plan: s.plan,
      mode: s.now.mode,
      now: s.now.holdings,
      before: (s.previous ?? s.now).holdings,
      value: returnOf(s.line, from),
    })),
    mixes: signalsOf(plans).map((s) => ({
      name: s.name,
      months: s.months
        .slice(-12)
        .map(({ month, holdings }) => ({ month, holdings })),
    })),
  };
};
export type MonthView = ReturnType<typeof toMonth>;

// The S&P 500's closes on the plans' days, or the one before a day without
const closesOn = (dates: string[], candles: Candle[]) => {
  let at = 0;
  return dates.map((date) => {
    while (at + 1 < candles.length && candles[at + 1].time <= date) at += 1;
    return Number(candles[at].close.toFixed(2));
  });
};

export const toCanary = (plans: Plans, gauges: Gauge[], spy: Candle[]) => {
  const signals = signalsOf(plans);
  const rows = signals.map(({ name, now }) => ({
    name,
    date: now.date,
    defense: defenseOf(now.holdings),
    birds: birdsOf(name, now.watched).map((bird) => ({
      ...bird,
      measure: measureOf(name, bird),
    })),
  }));
  const closes = closesOn(plans.dates, spy);
  return {
    asOf: plans.asOf,
    dates: plans.dates,
    flee: plans.stepAside,
    spy: closes,
    careful: isCareful(plans.stepAside[plans.stepAside.length - 1]),
    falls: fallsAfter(plans.stepAside, closes),
    rows,
    // Every strategy that trades, our own too
    days: plans.strategies
      .filter(({ plan }) => plan !== 'never')
      .map(({ name, now, next }) => ({
        name,
        next,
        holdings: now.holdings.map(({ name, ratio }) => ({ name, ratio })),
      })),
    gauges,
  };
};
export type CanaryView = ReturnType<typeof toCanary>;

// Three years of candles are enough for every indicator and period shown
const candleYears = 3;

type Holder = {
  name: string;
  fixed: boolean;
  plan: string;
  ratio: number;
  score: number | null;
  measure: Measure | null;
  months: number[];
};
export const toEtf = (
  plans: Plans,
  quotes: Quote[],
  name: string,
  candles: Candle[],
) => {
  const quote = quotes.find((x) => x.name === name);
  if (!quote) return null;

  const since = `${Number(quote.date.slice(0, 4)) - candleYears}${quote.date.slice(4)}`;
  const holders = plans.strategies
    .filter((s) => s.now.watched.some((x) => x.name === name))
    .map((s): Holder => {
      const seen = s.now.watched.findLast(
        (x): x is Watched & { score: number } =>
          x.name === name && x.score !== null,
      );
      return {
        name: s.name,
        fixed: s.kind === 'fixed',
        plan: s.plan,
        ratio: heldIn(s.now.holdings, name),
        score: seen?.score ?? null,
        measure: seen ? measureOf(s.name, seen) : null,
        months: s.months.map((m) => heldIn(m.holdings, name)),
      };
    })
    .sort((a, b) => b.ratio - a.ratio);

  return {
    name,
    price: quote.price,
    change: quote.change,
    candles: candles
      .filter(({ time }) => time >= since && time <= quote.date)
      .map(({ time, open, high, low, close, volume }) => ({
        time,
        open,
        high,
        low,
        close,
        volume,
      })),
    holders,
    months: plans.strategies[0].months.map(({ month }) => month),
  };
};
export type EtfView = NonNullable<ReturnType<typeof toEtf>>;

// Strategies first, then ETFs, each in the order they were added
export const toWatchlist = (
  plans: Plans,
  korea: KoreaPlans | null,
  quotes: Quote[],
  watched: string[],
) => {
  const pick = <T extends { name: string }>(all: T[]) =>
    watched.flatMap((name) => all.filter((x) => x.name === name));
  const thisYear = ({ dates, strategies }: AnyPlans) => {
    const from = startOf(dates, 'ytd');
    return pick(strategies).map(({ name, line }) => ({
      name,
      recent: round(line.slice(from)),
      price: null,
      change: returnOf(line, from),
    }));
  };

  return [
    ...thisYear(plans),
    ...(korea ? thisYear(korea) : []),
    ...pick(quotes).map(({ name, recent, price, change }) => ({
      name,
      recent,
      price,
      change,
    })),
  ];
};
export type WatchView = ReturnType<typeof toWatchlist>;
