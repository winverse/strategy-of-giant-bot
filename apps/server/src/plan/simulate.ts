import { keysOf, type PlanKey, tradingDaysOf } from '#plan/calendar';
import type { Every, Holding } from '#plan/plan.types';

export type Run = {
  // Value by day from `start` on, 100 on that day
  line: number[];
  // Indexes in the book's days this plan trades on
  days: number[];
  // Times the holdings changed after the start
  moves: number;
  // The latest trade, or the one in force at the start when none came after
  last: number;
};

export type Market = {
  // Every day with a signal; the returns start later, at `start`
  days: string[];
  start: number;
  // Dividend-adjusted closes, one for each of `days`
  closes: Record<string, number[]>;
};

export const createSimulator = (
  { days, start, closes }: Market,
  heldOn: (name: string, day: number) => Holding[],
) => {
  const trades = new Map<PlanKey, number[]>();
  const runs = new Map<string, Run>();

  const daysOf = (key: PlanKey) => {
    const known = trades.get(key) ?? tradingDaysOf(key, days);
    trades.set(key, known);
    return known;
  };

  // Signal and trade both use the close of the plan's day. What the day before
  // the start had chosen is bought at the start
  const run = (name: string, key: PlanKey): Run => {
    const id = `${name} ${key}`;
    const known = runs.get(id);
    if (known) return known;

    const plan = daysOf(key);
    const due = new Set(plan.filter((day) => day > start));
    let last = plan.findLast((day) => day <= start) ?? start;
    let value = 100;
    let moves = 0;
    let held = '';
    let units: [number[], number][] = [];
    const buy = (day: number, signalDay: number) => {
      const holdings = heldOn(name, signalDay);
      const total = holdings.reduce((sum, { ratio }) => sum + ratio, 0);
      units = holdings.map((holding) => [
        closes[holding.name],
        (value * holding.ratio) / total / closes[holding.name][day],
      ]);
      const now = holdings
        .map((holding) => `${holding.name}${holding.ratio}`)
        .sort()
        .join();
      if (held && now !== held) moves += 1;
      held = now;
    };

    buy(start, last);
    const line = [value];
    for (let day = start + 1; day < days.length; day += 1) {
      value = units.reduce(
        (sum, [close, count]) => sum + close[day] * count,
        0,
      );
      line.push(value);
      if (due.has(day)) {
        last = day;
        buy(day, day);
      }
    }

    const result = { line, days: plan, moves, last };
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

  return { run, best, finalOf };
};
