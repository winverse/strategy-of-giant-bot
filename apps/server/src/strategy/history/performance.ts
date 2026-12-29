import {
  endOfMonth,
  format,
  getISOWeek,
  getISOWeekYear,
  parseISO,
  subDays,
  subMonths,
} from 'date-fns';
import { twoDecimalPoint } from '#common/utils/number';
import type { RawHistoricalPrice } from '#price/price.types';
import { pickMonthEndPrices } from '#strategy/momentum/month-end';
import type {
  PricePoint,
  TickerPerformance,
  TrailingReturn,
} from '#strategy/strategy.types';
import { describeTicker } from '#strategy/tickers';

const day = (date: Date) => format(date, 'yyyy-MM-dd');

// Prices come newest first, so the first row on or before the date is the
// last trading day up to it (a weekend or holiday target takes the day before)
const closeOnOrBefore = (prices: RawHistoricalPrice[], date: string) =>
  prices.find((price) => price.date <= date);

const trailingReturn = (
  prices: RawHistoricalPrice[],
  target: Date,
): TrailingReturn => {
  const [latest] = prices;
  const from =
    closeOnOrBefore(prices, day(target)) ?? prices[prices.length - 1];

  return {
    from: from.date,
    rateOfReturn: twoDecimalPoint(
      (latest.adjustedClose / from.adjustedClose) * 100 - 100,
    ),
  };
};

// Returns up to the latest daily close over calendar windows: 7 days, 1 month
// and 6 months back from that close's date, each from the last trading day on
// or before the target date
export const trailingReturns = (prices: RawHistoricalPrice[]) => {
  const latestDate = parseISO(prices[0].date);

  return {
    week: trailingReturn(prices, subDays(latestDate, 7)),
    month: trailingReturn(prices, subMonths(latestDate, 1)),
    sixMonths: trailingReturn(prices, subMonths(latestDate, 6)),
  };
};

const weekOf = (date: string) => {
  const parsed = parseISO(date);
  return `${getISOWeekYear(parsed)}-${getISOWeek(parsed)}`;
};

// The month-end before the oldest of the 24 history months, so the chart
// covers the same months as the allocation history
export const seriesStart = (today: Date) => endOfMonth(subMonths(today, 25));

// Daily total return from the window's first close, with the drop from the
// highest close so far; thinned to the last close of each week and month
export const priceSeries = (prices: RawHistoricalPrice[], today: Date) => {
  const start = closeOnOrBefore(prices, day(seriesStart(today)));
  const daily = prices
    .filter((price) => !start || price.date >= start.date)
    .reverse();
  const base = daily[0].adjustedClose;

  let peak = base;
  const points: PricePoint[] = daily.map(({ date, adjustedClose }) => {
    peak = Math.max(peak, adjustedClose);
    return {
      date,
      index: twoDecimalPoint((adjustedClose / base) * 100),
      drawdown: twoDecimalPoint((adjustedClose / peak) * 100 - 100),
    };
  });

  const maxDrawdown = points.reduce((worst, point) =>
    point.drawdown < worst.drawdown ? point : worst,
  );

  const series = points.filter((point, index) => {
    const next = points[index + 1];
    return (
      index === 0 ||
      !next ||
      weekOf(next.date) !== weekOf(point.date) ||
      next.date.slice(0, 7) !== point.date.slice(0, 7)
    );
  });

  return {
    series,
    maxDrawdown: { date: maxDrawdown.date, drawdown: maxDrawdown.drawdown },
  };
};

export const toPerformance = (
  name: string,
  prices: RawHistoricalPrice[],
  today: Date,
  monthsAgo?: number[],
): TickerPerformance => {
  const [latest, previous] = prices;

  return {
    name,
    description: describeTicker(name),
    latest: {
      date: latest.date,
      adjustedClose: latest.adjustedClose,
      close: latest.close,
      change: previous
        ? twoDecimalPoint((latest.close / previous.close) * 100 - 100)
        : null,
    },
    trailing: trailingReturns(prices),
    ...priceSeries(prices, today),
    scoreDates: pickMonthEndPrices(prices, today, monthsAgo).map(
      ({ date }) => date,
    ),
  };
};
