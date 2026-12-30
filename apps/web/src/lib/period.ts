import type { PortfolioPoint, Strategy } from '@/lib/api';
import { firstMonthAfterHaa } from '@/lib/compare';

// Indexes into the daily series, both ends included; from is the close the
// return is measured from
export type Period = { from: number; to: number };

export type YearReturn = {
  year: number;
  period: Period;
  return: number; // percent
  finished: boolean;
  early: boolean; // over before the strategy was published
};

// Rounded as printed, so a sign always agrees with its figure
export const returnOver = (
  points: PortfolioPoint[],
  from: number,
  to: number,
) => Number(((points[to].value / points[from].value - 1) * 100).toFixed(2));

// The last close on or before the same day `months` earlier; a month without
// that day uses its last one. Undefined when the prices start later.
export const monthsBack = (
  points: PortfolioPoint[],
  months: number,
): Period | undefined => {
  const last = points.at(-1);
  if (!last) return undefined;
  const [year, month, day] = last.date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
  const target = new Date(
    Date.UTC(year, month - 1 - months, Math.min(day, lastDay)),
  )
    .toISOString()
    .slice(0, 10);
  const from = points.findLastIndex(({ date }) => date <= target);

  return from < 0 ? undefined : { from, to: points.length - 1 };
};

// The last `days` trading days, from the close before them
export const daysBack = (
  points: PortfolioPoint[],
  days: number,
): Period | undefined => {
  const to = points.length - 1;
  return to < days ? undefined : { from: to - days, to };
};

// From the last close of the year before. Undefined when the prices start later.
export const yearToDate = (points: PortfolioPoint[]): Period | undefined => {
  const to = points.length - 1;
  const year = points.at(-1)?.date.slice(0, 4) ?? '';
  const from = points.findLastIndex(({ date }) => date.slice(0, 4) < year);
  return from < 0 ? undefined : { from, to };
};

// The first day of the first full month after the strategy was published
const publishedFrom = (strategy: Strategy) =>
  strategy === 'HAA' ? `${firstMonthAfterHaa}-01` : '';

// Closes before this index were worked out after the fact
export const publishedAt = (strategy: Strategy, points: PortfolioPoint[]) => {
  const at = points.findIndex(({ date }) => date >= publishedFrom(strategy));
  return at < 0 ? points.length : at;
};

// Calendar years measured from the last close of the year before. The year the
// series starts in is left out: it holds only the close the next year is
// measured from, or a part of a year that would pass for all of it.
export const yearReturns = (
  strategy: Strategy,
  points: PortfolioPoint[],
): YearReturn[] => {
  const yearAt = (i: number) => points[i].date.slice(0, 4);
  const starts = points.flatMap((_, i) =>
    i > 0 && yearAt(i) !== yearAt(i - 1) ? [i] : [],
  );

  return starts.map((start, n) => {
    const to = (starts[n + 1] ?? points.length) - 1;
    return {
      year: Number(yearAt(start)),
      period: { from: start - 1, to },
      return: returnOver(points, start - 1, to),
      finished: n < starts.length - 1,
      early: points[to].date < publishedFrom(strategy),
    };
  });
};

// At most about `count` closes to draw, with the highest, the lowest and the
// ends always among them
export const thin = (
  points: PortfolioPoint[],
  { from, to }: Period,
  count: number,
) => {
  let high = from;
  let low = from;
  for (let i = from; i <= to; i++) {
    if (points[i].value > points[high].value) high = i;
    if (points[i].value < points[low].value) low = i;
  }
  const step = Math.max(1, Math.ceil((to - from) / count));
  const kept = new Set([high, low, to]);
  for (let i = from; i <= to; i += step) kept.add(i);

  return { high, low, kept: [...kept].toSorted((a, b) => a - b) };
};

// The values on the same days as `days`, or undefined when one is missing
export const onDays = (points: PortfolioPoint[], days: PortfolioPoint[]) => {
  const byDate = new Map(points.map((point) => [point.date, point]));
  const own = days.flatMap(({ date }) => byDate.get(date) ?? []);

  return own.length === days.length ? own : undefined;
};
