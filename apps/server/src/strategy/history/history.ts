import { endOfMonth, format, subMonths } from 'date-fns';
import type { RawHistoricalPrice } from '#price/price.types';
import { toAllocationView } from '#strategy/allocation/view';
import { momentumWeights, scoreTicker } from '#strategy/momentum/score';
import type {
  AllocationHistory,
  MomentumScoreSummary,
  Strategy,
} from '#strategy/strategy.types';
import { describeTicker, tickersByStrategy } from '#strategy/tickers';

export type PricesOf = (ticker: string) => RawHistoricalPrice[];

// The scores of every ticker a strategy compares, by group, as of `today`
// (the base month-end is the end of the month before it)
export const toSummary = (
  strategy: Strategy,
  pricesOf: PricesOf,
  today: Date,
): MomentumScoreSummary[] =>
  Object.entries(tickersByStrategy[strategy]).map(([group, tickers]) => ({
    group,
    tickers: tickers.map((ticker) => ({
      ...scoreTicker(
        ticker,
        pricesOf(ticker),
        today,
        momentumWeights[strategy],
      ),
      description: describeTicker(ticker),
    })),
  }));

export const historyMonths = 24;

// Month-ends the simulated portfolio buys: enough to reach the December before
// five whole calendar years (72 back in December, 73 while January has no close
// yet), plus one month of margin
export const portfolioMonths = 74;

// The oldest month-end a score as of `today` compares is 13 months back
// (12 months before the base month-end). Prices that start later would make
// pickMonthEndPrices fall back to the oldest row, so such a month is skipped.
const coversLookBack = (prices: RawHistoricalPrice[], today: Date) => {
  const oldest = prices[prices.length - 1]?.date;

  return (
    oldest !== undefined &&
    oldest <= format(endOfMonth(subMonths(today, 13)), 'yyyy-MM-dd')
  );
};

// The allocation the rules gave at each of the last 24 month-ends, oldest
// first, from the same scoring and allocation functions as this month's
export const toHistory = (
  strategy: Strategy,
  pricesOf: PricesOf,
  today: Date,
  months = historyMonths,
): AllocationHistory => {
  const tickers = Object.values(tickersByStrategy[strategy]).flat();

  return {
    strategy,
    months: Array.from({ length: months }, (_, index) =>
      subMonths(today, months - 1 - index),
    )
      .filter((at) =>
        tickers.every((ticker) => coversLookBack(pricesOf(ticker), at)),
      )
      .map((at) => {
        const summary = toSummary(strategy, pricesOf, at);
        const { strategy: _, ...view } = toAllocationView(strategy, summary);

        return {
          ...view,
          scores: summary.flatMap(({ group, tickers }) =>
            tickers.map(({ name, momentumScore }) => ({
              name,
              group,
              momentumScore,
            })),
          ),
        };
      }),
  };
};
