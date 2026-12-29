import {
  type benchmarkName,
  isStrategy,
  type PortfolioPoint,
  type Strategy,
} from '@/lib/api';

export type Measure = 'return' | 'drawdown' | 'recovery';

// A strategy, or the fixed mix they are all held against
export type LineName = Strategy | typeof benchmarkName;

// Daily values of each line on the dates they all have
export type Track = { name: LineName; values: number[] };
export type Comparison = { dates: string[]; tracks: Track[] };

// Indexes into dates, both ends included
export type Span = { from: number; to: number };

export type Outcome = {
  name: LineName;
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
  series: { name: LineName; points: PortfolioPoint[] }[],
): Comparison => {
  const byDate = series.map(
    ({ points }) => new Map(points.map(({ date, value }) => [date, value])),
  );
  const dates = (series[0]?.points ?? [])
    .map(({ date }) => date)
    .filter((date) => byDate.every((values) => values.has(date)));

  return {
    dates,
    tracks: series.map(({ name }, i) => ({
      name,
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
  tracks.map(({ name, values }) => {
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
      name,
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

// Every line in order; only a strategy can lead, whatever the fixed mix did
export const compareOutcomes = (outcomes: Outcome[], measure: Measure) => {
  const ranked = outcomes.toSorted(
    (a, b) => rank(b, measure) - rank(a, measure),
  );
  const strategies = ranked.flatMap(({ name, ...outcome }) =>
    isStrategy(name)
      ? [{ strategy: name, at: rank({ name, ...outcome }, measure) }]
      : [],
  );
  const leaders = strategies
    .filter(({ at }) => at === strategies[0].at)
    .map(({ strategy }) => strategy);

  return { ranked, leaders };
};
