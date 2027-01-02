import {
  addDays,
  endOfMonth,
  format,
  isWeekend,
  parseISO,
  startOfISOWeek,
} from 'date-fns';
import { twoDecimalPoint } from '#common/utils/number';
import type { RawHistoricalPrice } from '#price/price.types';
import type { Candle, CandleInterval } from '#strategy/strategy.types';

export const candleIntervals: CandleInterval[] = ['day', 'week', 'month'];

const day = (date: Date) => format(date, 'yyyy-MM-dd');

// The first calendar day of the bar a trading day belongs to: the day itself,
// the Monday of its week, or the 1st of its month
export const periodStart = (date: string, interval: CandleInterval) => {
  if (interval === 'day') return date;
  if (interval === 'week') return day(startOfISOWeek(parseISO(date)));
  return `${date.slice(0, 7)}-01`;
};

// The last calendar day of that bar: the day, the Sunday, the month's last day
const periodEnd = (start: string, interval: CandleInterval) => {
  if (interval === 'day') return start;
  if (interval === 'week') return day(addDays(parseISO(start), 6));
  return day(endOfMonth(parseISO(start)));
};

// The first Monday-to-Friday date on or after a bar's start
const firstWeekday = (start: string) => {
  let date = parseISO(start);
  while (isWeekend(date)) date = addDays(date, 1);
  return day(date);
};

// Daily rows (raw, unadjusted OHLC; newest first, as the cache stores them)
// folded into day, week (Monday to Sunday) or calendar-month bars, oldest
// first: open = first open, high = max, low = min, close = last close,
// volume = sum. A bar whose period has not ended by `today` (yyyy-MM-dd) is
// marked in progress. `change` is the close against the previous bar's close.
// An oldest week or month that starts after its first weekday is left out.
export const toCandles = (
  prices: RawHistoricalPrice[],
  interval: CandleInterval,
  today: string,
): Candle[] => {
  const ascending = [...prices].sort((a, b) => a.date.localeCompare(b.date));
  const candles: Candle[] = [];

  for (const price of ascending) {
    const time = periodStart(price.date, interval);
    const last = candles.at(-1);

    if (last && last.time === time) {
      last.high = Math.max(last.high, price.high);
      last.low = Math.min(last.low, price.low);
      last.close = price.close;
      last.volume += price.volume;
      last.to = price.date;
      continue;
    }

    candles.push({
      time,
      from: price.date,
      to: price.date,
      open: price.open,
      high: price.high,
      low: price.low,
      close: price.close,
      volume: price.volume,
      change: null,
      inProgress: false,
    });
  }

  // The price window starts on an arbitrary day, so the oldest week or month
  // may hold only its last few days; such a bar would show a false open
  const [oldest] = candles;
  const complete =
    oldest && oldest.from > firstWeekday(oldest.time)
      ? candles.slice(1)
      : candles;

  return complete.map((candle, index) => {
    const previous = complete[index - 1];

    return {
      ...candle,
      change: previous
        ? twoDecimalPoint((candle.close / previous.close) * 100 - 100)
        : null,
      inProgress: periodEnd(candle.time, interval) >= today,
    };
  });
};
