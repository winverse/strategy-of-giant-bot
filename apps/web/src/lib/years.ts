import type { PortfolioPoint, Strategy } from '@/lib/api';
import { firstMonthAfterHaa } from '@/lib/compare';

// A close, as a place in its year (0 to 1) and percent since the year began
export type YearPoint = { at: number; value: number };

export type YearResult = {
  year: number;
  return: number; // percent, from the last close of the year before
  drawdown: number; // percent below the highest close so far, 0 or below
  peak: YearPoint; // where the deepest drop began
  low: YearPoint; // and where it ended
  points: YearPoint[];
  finished: boolean;
};

const round = (value: number) => Number(value.toFixed(2));
const change = (from: number, to: number) => (to / from - 1) * 100;

const placeInYear = (date: string) => {
  const year = Number(date.slice(0, 4));
  const start = Date.UTC(year - 1, 11, 31);
  return (Date.parse(date) - start) / (Date.UTC(year, 11, 31) - start);
};

// Calendar years the prices cover from their very start. The first year in the
// window is left out: it holds only the close the next year is measured
// from, or a part of a year that would pass for all of it. Figures are rounded as printed, so a sign
// always agrees with its figure.
export const yearResults = (points: PortfolioPoint[]): YearResult[] => {
  const lastYear = points.at(-1)?.date.slice(0, 4);
  const starts = points.flatMap(({ date }, i) =>
    i > 0 && date.slice(0, 4) !== points[i - 1].date.slice(0, 4) ? [i] : [],
  );

  return starts.map((start, n) => {
    const base = points[start - 1].value;
    const year = points[start].date.slice(0, 4);
    const line = [
      { at: 0, value: 0 },
      ...points.slice(start, starts[n + 1]).map(({ date, value }) => ({
        at: placeInYear(date),
        value: change(base, value),
      })),
    ];
    let top = line[0];
    let peak = top;
    let low = top;
    let drawdown = 0;
    for (const point of line) {
      if (point.value >= top.value) top = point;
      const drop = change(100 + top.value, 100 + point.value);
      if (drop < drawdown) {
        drawdown = drop;
        peak = top;
        low = point;
      }
    }

    return {
      year: Number(year),
      return: round(line[line.length - 1].value),
      drawdown: round(drawdown),
      peak,
      low,
      points: line,
      finished: year !== lastYear,
    };
  });
};

// How much of the year, 0 to 1, came before HAA was published
export const shareBeforePublished = (strategy: Strategy, year: number) => {
  if (strategy !== 'HAA') return 0;
  const [publishedYear, firstMonth] = firstMonthAfterHaa.split('-').map(Number);
  if (year !== publishedYear) return year < publishedYear ? 1 : 0;
  return (firstMonth - 1) / 12;
};
