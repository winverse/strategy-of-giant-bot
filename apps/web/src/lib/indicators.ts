import type { Candle } from '@/lib/api';

type Values = (number | null)[];

export const average = (values: number[], days: number): Values =>
  values.map((_, i) =>
    i < days - 1
      ? null
      : values.slice(i - days + 1, i + 1).reduce((a, b) => a + b, 0) / days,
  );

// Starts from the plain average of the first `days` values
export const exponential = (values: Values, days: number): Values => {
  let before = 0;
  let seen = 0;
  return values.map((value) => {
    if (value === null) return null;
    seen += 1;
    if (seen <= days) {
      before += value / days;
      return seen < days ? null : before;
    }
    before += (value - before) * (2 / (days + 1));
    return before;
  });
};

// Wilder's smoothing
export const strength = (values: number[], days = 14): Values => {
  let gain = 0;
  let loss = 0;
  return values.map((value, i) => {
    if (i === 0) return null;
    const move = value - values[i - 1];
    const up = Math.max(move, 0);
    const down = Math.max(-move, 0);
    if (i <= days) {
      gain += up / days;
      loss += down / days;
      if (i < days) return null;
    } else {
      gain = (gain * (days - 1) + up) / days;
      loss = (loss * (days - 1) + down) / days;
    }
    return loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  });
};

export const bollinger = (values: number[], days = 20, width = 2) => {
  const middle = average(values, days);
  const spread = middle.map((mean, i) =>
    mean === null
      ? null
      : Math.sqrt(
          values
            .slice(i - days + 1, i + 1)
            .reduce((sum, value) => sum + (value - mean) ** 2, 0) / days,
        ),
  );
  const band = (side: number): Values =>
    middle.map((mean, i) =>
      mean === null ? null : mean + side * width * (spread[i] ?? 0),
    );
  return { upper: band(1), middle, lower: band(-1) };
};

const minus = (a: Values, b: Values): Values =>
  a.map((value, i) => {
    const other = b[i];
    return value === null || other === null ? null : value - other;
  });
export const convergence = (values: number[]) => {
  const line = minus(exponential(values, 12), exponential(values, 26));
  const signal = exponential(line, 9);
  return { line, signal, bars: minus(line, signal) };
};

export type Unit = 'day' | 'week' | 'month';

// Day bars joined into weeks (from Monday) or months, dated by their last day.
// The first one is left out: the days may start in the middle of it
export const joinCandles = (candles: Candle[], unit: Unit) => {
  const bars = new Map<string, Candle>();
  for (const candle of candles) {
    const time = Date.parse(candle.time);
    const monday = (new Date(time).getUTCDay() + 6) % 7;
    const key =
      unit === 'day'
        ? candle.time
        : unit === 'month'
          ? candle.time.slice(0, 7)
          : String(time - monday * 86_400_000);
    const bar = bars.get(key);
    bars.set(
      key,
      bar
        ? {
            time: candle.time,
            open: bar.open,
            high: Math.max(bar.high, candle.high),
            low: Math.min(bar.low, candle.low),
            close: candle.close,
            volume: bar.volume + candle.volume,
          }
        : candle,
    );
  }
  return [...bars.values()].slice(unit === 'day' ? 0 : 1);
};
