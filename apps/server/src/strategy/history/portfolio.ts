import { format, parseISO, subDays, subMonths } from 'date-fns';
import { twoDecimalPoint } from '#common/utils/number';
import type { PricesOf } from '#strategy/history/history';
import type {
  AllocationMonth,
  PortfolioPoint,
  PortfolioRebalance,
  TrailingReturn,
} from '#strategy/strategy.types';

// One month-end's target: weights that add to 1
export type Target = { date: string; weights: Map<string, number> };

// Month-end allocations as targets, oldest first. Ratios are normalised to add
// to 1 (DAA's six 16.67% add to 100.02), and a ticker listed twice is summed.
export const toTargets = (months: AllocationMonth[]): Target[] =>
  months
    .filter((month): month is AllocationMonth & { baseDate: string } =>
      Boolean(month.baseDate),
    )
    .map(({ baseDate, holdings }) => {
      const total = holdings.reduce((sum, { ratio }) => sum + ratio, 0);
      const weights = new Map<string, number>();
      for (const { name, ratio } of holdings) {
        weights.set(name, (weights.get(name) ?? 0) + ratio / total);
      }
      return { date: baseDate, weights };
    });

// Daily value of a portfolio that buys each month-end's allocation at that
// month-end's close and holds it, weights drifting with prices, until the next
// month-end. Valued with adjusted closes (total return), 100 at the first
// month-end. `calendar` is every trading date seen; a held ticker without a row
// on one of them keeps its last close. No fees, taxes or slippage.
export const simulatePortfolio = (
  targets: Target[],
  pricesOf: PricesOf,
  calendar: string[],
): PortfolioPoint[] => {
  const [first] = targets;
  if (!first) return [];

  const tickers = [
    ...new Set(targets.flatMap(({ weights }) => [...weights.keys()])),
  ];
  const closes = new Map(
    tickers.map((ticker) => [
      ticker,
      new Map(
        pricesOf(ticker).map(({ date, adjustedClose }) => [
          date,
          adjustedClose,
        ]),
      ),
    ]),
  );
  const lastClose = new Map<string, number>();
  const dates = [...new Set(calendar)].sort();

  // Seed last closes from rows before the first month-end, so a ticker with
  // no row on that day still has a price
  for (const date of dates.filter((date) => date < first.date)) {
    for (const ticker of tickers) {
      const close = closes.get(ticker)?.get(date);
      if (close !== undefined) lastClose.set(ticker, close);
    }
  }

  const priceOf = (ticker: string, date: string) => {
    const close = lastClose.get(ticker);
    if (close === undefined) {
      throw new Error(`No close for ${ticker} on or before ${date}`);
    }
    return close;
  };

  let units = new Map<string, number>();
  let next = 0;
  const points: PortfolioPoint[] = [];

  for (const date of dates.filter((date) => date >= first.date)) {
    for (const ticker of tickers) {
      const close = closes.get(ticker)?.get(date);
      if (close !== undefined) lastClose.set(ticker, close);
    }

    const value =
      next === 0
        ? 100
        : [...units].reduce(
            (sum, [ticker, held]) => sum + held * priceOf(ticker, date),
            0,
          );

    // Rebalance at the close of each month-end (or the first date after it
    // when the month-end itself is missing from the calendar)
    if (next < targets.length && date >= targets[next].date) {
      units = new Map(
        [...targets[next].weights].map(([ticker, weight]) => [
          ticker,
          (value * weight) / priceOf(ticker, date),
        ]),
      );
      next += 1;
    }

    points.push({ date, value });
  }

  return points;
};

const day = (date: Date) => format(date, 'yyyy-MM-dd');

// The last point on or before the date (a weekend or holiday target takes the
// trading day before); undefined when the series starts after it
const pointOnOrBefore = (points: PortfolioPoint[], date: string) =>
  points.filter((point) => point.date <= date).at(-1);

const windowReturn = (
  points: PortfolioPoint[],
  target: Date,
): TrailingReturn | null => {
  const latest = points.at(-1);
  const from = pointOnOrBefore(points, day(target));
  if (!latest || !from) return null;

  return {
    from: from.date,
    rateOfReturn: twoDecimalPoint((latest.value / from.value) * 100 - 100),
  };
};

// Windows back from the latest close: 7 calendar days, then 1 month and 1, 3
// and 5 years. A window that starts before the first month-end bought is null
// (not enough price history), never a shorter window in disguise.
export const portfolioReturns = (points: PortfolioPoint[]) => {
  const latest = points.at(-1);
  if (!latest) {
    return {
      week: null,
      month: null,
      year: null,
      threeYears: null,
      fiveYears: null,
    };
  }
  const latestDate = parseISO(latest.date);

  return {
    week: windowReturn(points, subDays(latestDate, 7)),
    month: windowReturn(points, subMonths(latestDate, 1)),
    year: windowReturn(points, subMonths(latestDate, 12)),
    threeYears: windowReturn(points, subMonths(latestDate, 36)),
    fiveYears: windowReturn(points, subMonths(latestDate, 60)),
  };
};

// Where the daily series starts: the last close before the five calendar years
// that precede the latest one, so a year never drops out half-way through.
// Undefined when the prices do not reach back that far.
export const yearsStart = (points: PortfolioPoint[]) => {
  const latest = points.at(-1);
  if (!latest) return undefined;

  return pointOnOrBefore(points, `${Number(latest.date.slice(0, 4)) - 6}-12-31`)
    ?.date;
};

// The month-end in force at `from` (the last one on or before it) and every
// one after, with what was bought, and whether that differs from the month
// before. The first tells what the chart's opening value holds.
export const rebalancesSince = (
  months: AllocationMonth[],
  from: string,
): PortfolioRebalance[] => {
  const key = (month?: AllocationMonth) =>
    (month?.holdings ?? [])
      .map(({ name, ratio }) => `${name}:${ratio}`)
      .sort()
      .join(',');
  const inForce = months.reduce(
    (last, { baseDate }, index) =>
      baseDate !== null && baseDate <= from ? index : last,
    -1,
  );

  return months.flatMap((month, index) =>
    month.baseDate && index >= inForce
      ? [
          {
            date: month.baseDate,
            mode: month.mode,
            holdings: month.holdings.map(({ name, ratio }) => ({
              name,
              ratio,
            })),
            changed: index === 0 || key(month) !== key(months[index - 1]),
          },
        ]
      : [],
  );
};

const round4 = (value: number) => Number(value.toFixed(4));

// Points from the window's start (the first point when unset), indexed to 100
// there
export const seriesFrom = (points: PortfolioPoint[], from?: string) => {
  const start = from ? points.findIndex((point) => point.date === from) : 0;
  const slice = points.slice(Math.max(start, 0));
  const base = slice[0]?.value ?? 1;

  return slice.map(({ date, value }) => ({
    date,
    value: round4((value / base) * 100),
  }));
};
