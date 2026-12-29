import type { PortfolioPoint, Strategy } from '@/lib/api';

export type Measure = 'return' | 'drawdown' | 'recovery';

// Daily values of each strategy on the dates they all have
export type Track = { strategy: Strategy; values: number[] };
export type Comparison = { dates: string[]; tracks: Track[] };

// Indexes into dates, both ends included
export type Span = { from: number; to: number };

export type Outcome = {
  strategy: Strategy;
  return: number; // percent
  drawdown: number; // percent, 0 or below
  recovery: number; // most days in a row below an earlier peak
  underwater: Span | null; // where those days are
  ongoing: boolean; // still below that peak on the last date
};

// HAA was published in February 2023; the first full month after it
export const firstMonthAfterHaa = '2023-03';

const dayMs = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / dayMs);

export const compareTracks = (
  series: { strategy: Strategy; points: PortfolioPoint[] }[],
): Comparison => {
  const byDate = series.map(
    ({ points }) => new Map(points.map(({ date, value }) => [date, value])),
  );
  const dates = (series[0]?.points ?? [])
    .map(({ date }) => date)
    .filter((date) => byDate.every((values) => values.has(date)));

  return {
    dates,
    tracks: series.map(({ strategy }, i) => ({
      strategy,
      values: dates.map((date) => byDate[i].get(date) as number),
    })),
  };
};

// The first trading day of each month that leaves at least a year to look at
export const startIndexes = (dates: string[]) => {
  const last = dates.at(-1);
  if (!last) return [];
  const limit = `${Number(last.slice(0, 4)) - 1}${last.slice(4)}`;

  return dates.flatMap((date, i) =>
    date <= limit && date.slice(0, 7) !== dates[i - 1]?.slice(0, 7) ? [i] : [],
  );
};

// Percent below the highest value since the start, for each day from it
export const drawdownsFrom = (values: number[], start: number) => {
  let peak = 0;
  return values.slice(start).map((value) => {
    peak = Math.max(peak, value);
    return (value / peak - 1) * 100;
  });
};

export const measureFrom = (
  { dates, tracks }: Comparison,
  start: number,
): Outcome[] =>
  tracks.map(({ strategy, values }) => {
    const last = values.length - 1;
    let peakAt = start;
    let drawdown = 0;
    let recovery = 0;
    let underwater: Span | null = null;

    for (let i = start; i <= last; i++) {
      if (values[i] >= values[peakAt]) {
        peakAt = i;
        continue;
      }
      drawdown = Math.min(drawdown, (values[i] / values[peakAt] - 1) * 100);
      const days = daysBetween(dates[peakAt], dates[i]);
      if (days > recovery) {
        recovery = days;
        underwater = { from: peakAt, to: i };
      }
    }

    return {
      strategy,
      return: (values[last] / values[start] - 1) * 100,
      drawdown,
      recovery,
      underwater,
      ongoing: underwater?.to === last,
    };
  });

// Higher is better for every measure once recovery is turned around. Rounded
// as the screen prints it, so equal figures always share a place.
const rank = (outcome: Outcome, measure: Measure) =>
  measure === 'recovery'
    ? -outcome.recovery
    : Number(outcome[measure].toFixed(2));

// Closer than this and the headline says "조금"
const closeBy: Record<Measure, number> = {
  return: 2,
  drawdown: 2,
  recovery: 30,
};

export const compareOutcomes = (outcomes: Outcome[], measure: Measure) => {
  const ranked = outcomes.toSorted(
    (a, b) => rank(b, measure) - rank(a, measure),
  );
  const best = rank(ranked[0], measure);
  const leaders = ranked
    .filter((outcome) => rank(outcome, measure) === best)
    .map(({ strategy }) => strategy);
  const next = ranked[leaders.length];

  return {
    ranked,
    leaders,
    close:
      leaders.length === 1 &&
      next !== undefined &&
      best - rank(next, measure) < closeBy[measure],
  };
};
