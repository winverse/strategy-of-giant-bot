import { keysOf, type PlanKey, tradingDaysOf } from '#plan/calendar';
import type { Every, Holding } from '#plan/plan.types';

export type Run = {
  // Value by day from `start` on, 100 on that day
  line: number[];
  // Indexes in the book's days this plan trades on
  days: number[];
  // Times the holdings changed after the start
  moves: number;
  // Bought and sold after the start, each time in portfolios: selling all of it
  // to buy another is 2
  traded: number;
  // The day of the latest signal. It may still wait for a close to trade at
  last: number;
};

export type Market = {
  // Every day with a signal; the returns start later, at `start`
  days: string[];
  start: number;
  // Dividend-adjusted closes, one for each of `days`
  closes: Record<string, number[]>;
  // Where a day's signal trades, when that is not the same close: the day it is
  // done by (none yet: undefined) and the price of each then
  fills?: {
    by: (number | undefined)[];
    prices: Record<string, number[]>;
  };
};

// What was held on average from `start` to `end`, by the days each was held. A
// signal at the last close has earned nothing yet, so it does not count
export const averageHeld = (
  signals: number[],
  { start, end }: { start: number; end: number },
  heldOn: (day: number) => Holding[],
): Holding[] => {
  const sums = new Map<string, number>();
  signals.forEach((day, i) => {
    const length = Math.min(signals[i + 1] ?? end, end) - Math.max(day, start);
    if (length <= 0) return;
    for (const { name, ratio } of heldOn(day))
      sums.set(name, (sums.get(name) ?? 0) + ratio * length);
  });
  return [...sums].map(([name, sum]) => ({
    name,
    ratio: sum / (end - start),
    defenseRatio: 0,
  }));
};

export const createSimulator = (
  { days, start, closes, fills }: Market,
  heldOn: (name: string, day: number) => Holding[],
) => {
  const trades = new Map<PlanKey, number[]>();
  const runs = new Map<string, Run>();

  const daysOf = (key: PlanKey) => {
    const known = trades.get(key) ?? tradingDaysOf(key, days);
    trades.set(key, known);
    return known;
  };

  const doneBy = (day: number) => (fills ? fills.by[day] : day);

  // Without fills, signal and trade both use the close of the plan's day. What
  // was held on the first day is bought at its close
  const run = (name: string, key: PlanKey): Run => {
    const id = `${name} ${key}`;
    const known = runs.get(id);
    if (known) return known;

    const plan = daysOf(key);
    const isHeld = (day: number) => (doneBy(day) ?? days.length) <= start;
    const due = plan.filter((day) => !isHeld(day));
    let moves = 0;
    let traded = 0;
    let held = '';
    let units: [string, number][] = [];
    const worth = (prices: Record<string, number[]>, day: number) =>
      units.reduce(
        (sum, [ticker, count]) => sum + prices[ticker][day] * count,
        0,
      );
    const buy = (
      value: number,
      prices: Record<string, number[]>,
      day: number,
      signalDay = day,
    ) => {
      const holdings = heldOn(name, signalDay);
      const total = holdings.reduce((sum, { ratio }) => sum + ratio, 0);
      const before = new Map(units);
      units = holdings.map((holding) => [
        holding.name,
        (value * holding.ratio) / total / prices[holding.name][day],
      ]);
      if (held) {
        const after = new Map(units);
        for (const ticker of new Set([...before.keys(), ...after.keys()]))
          traded +=
            (Math.abs((after.get(ticker) ?? 0) - (before.get(ticker) ?? 0)) *
              prices[ticker][day]) /
            value;
      }
      const now = holdings
        .map((holding) => `${holding.name}${holding.ratio}`)
        .sort()
        .join();
      if (held && now !== held) moves += 1;
      held = now;
    };

    buy(100, closes, start, plan.findLast(isHeld) ?? start);
    const line = [100];
    const prices = fills?.prices ?? closes;
    let next = 0;
    for (let day = start + 1; day < days.length; day += 1) {
      while (next < due.length && (doneBy(due[next]) ?? days.length) <= day) {
        buy(worth(prices, due[next]), prices, due[next]);
        next += 1;
      }
      line.push(worth(closes, day));
    }

    const last = plan.at(-1) ?? start;
    const result = { line, days: plan, moves, traded, last };
    runs.set(id, result);
    return result;
  };

  const finalOf = (name: string, key: PlanKey) =>
    run(name, key).line.at(-1) ?? 100;

  // Highest final value, known only with hindsight; the later day wins a tie
  const best = (name: string, every: Every): PlanKey =>
    keysOf[every].reduce((top, key) =>
      finalOf(name, key) >= finalOf(name, top) ? key : top,
    );

  return { run, best, finalOf, doneBy };
};
