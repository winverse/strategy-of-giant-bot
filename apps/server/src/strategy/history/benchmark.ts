import { format } from 'date-fns';
import type { PricesOf } from '#strategy/history/history';
import {
  seriesFrom,
  simulatePortfolio,
  type Target,
  yearsStart,
} from '#strategy/history/portfolio';
import type { Benchmark } from '#strategy/strategy.types';
import type { Ticker } from '#strategy/tickers';

// The plain stock and bond mix the strategies are compared with: no signal,
// weights put back once a year
const weights: [Ticker, number][] = [
  ['SPY', 0.6],
  ['AGG', 0.4],
];

export const benchmarkTickers = weights.map(([ticker]) => ticker);

// The first finished month-end in the prices, then every December's
export const benchmarkTargets = (dates: string[], today: Date): Target[] => {
  const thisMonth = format(today, 'yyyy-MM');
  const sorted = [...new Set(dates)].sort();
  const monthEnds = sorted.filter(
    (date, index) =>
      date.slice(0, 7) < thisMonth &&
      date.slice(0, 7) !== sorted[index + 1]?.slice(0, 7),
  );

  return monthEnds
    .filter((date, index) => index === 0 || date.slice(5, 7) === '12')
    .map((date) => ({ date, weights: new Map(weights) }));
};

export const toBenchmark = (pricesOf: PricesOf, today: Date): Benchmark => {
  const days = benchmarkTickers.map((ticker) =>
    pricesOf(ticker).map(({ date }) => date),
  );
  // Nothing can be bought before every ticker has a price
  const start =
    days
      .map((dates) => dates.at(-1) ?? '')
      .sort()
      .at(-1) ?? '';
  const calendar = days.flat().filter((date) => date >= start);
  const points = simulatePortfolio(
    benchmarkTargets(calendar, today),
    pricesOf,
    calendar,
  );

  return {
    name: '60/40',
    asOf: points.at(-1)?.date ?? null,
    series: seriesFrom(points, yearsStart(points)),
  };
};
