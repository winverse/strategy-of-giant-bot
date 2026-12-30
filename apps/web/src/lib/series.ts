export const periods = {
  p1m: 1,
  p6m: 6,
  ytd: 0,
  p1y: 12,
  p5y: 60,
  max: -1,
} as const;
export type Period = keyof typeof periods;
export const periodNames = Object.keys(periods) as Period[];

const YEAR = 31_557_600_000;

// Index of the close a period starts from: the last one on or before the same
// day that many months earlier
export const startOf = (dates: string[], period: Period) => {
  const months = periods[period];
  if (months < 0) return 0;

  const [year, month, day] = dates[dates.length - 1].split('-').map(Number);
  const size = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
  const target =
    months === 0
      ? `${year - 1}-12-31`
      : new Date(Date.UTC(year, month - 1 - months, Math.min(day, size)))
          .toISOString()
          .slice(0, 10);

  return Math.max(
    0,
    dates.findLastIndex((date) => date <= target),
  );
};

export const returnOf = (line: number[], from = 0, to = line.length - 1) =>
  (line[to] / line[from] - 1) * 100;

export const percentsFrom = (line: number[], from: number) =>
  line.slice(from).map((value) => (value / line[from] - 1) * 100);

// Percent below the highest value so far, day by day
export const fallsFrom = (line: number[], from: number) => {
  let top = 0;
  return line.slice(from).map((value) => {
    top = Math.max(top, value);
    return (value / top - 1) * 100;
  });
};
export const deepestFall = (line: number[], from: number) =>
  Math.min(...fallsFrom(line, from));

export const yearsIn = (dates: string[], from = 0) =>
  (Date.parse(dates[dates.length - 1]) - Date.parse(dates[from])) / YEAR;

// A year's return that would give the same end value
export const yearlyOf = (final: number, dates: string[], from = 0) =>
  (final ** (1 / yearsIn(dates, from)) - 1) * 100;

export const factsOf = (line: number[], dates: string[], from: number) => {
  const values = line.slice(from);
  const moves = values.slice(1).map((value, i) => value / values[i] - 1);
  const mean = moves.reduce((a, b) => a + b, 0) / moves.length;
  const spread =
    moves.reduce((a, b) => a + (b - mean) ** 2, 0) / (moves.length - 1);
  const ends = dates.flatMap((date, i) =>
    i >= from && dates[i + 1]?.slice(0, 7) !== date.slice(0, 7) ? [i] : [],
  );

  return {
    yearly: yearlyOf(line[line.length - 1] / line[from], dates, from),
    fall: deepestFall(line, from),
    // One day alone has no spread
    volatility: moves.length > 1 ? Math.sqrt(spread * 252) * 100 : null,
    up: ends.slice(1).filter((end, i) => line[end] > line[ends[i]]).length,
    months: ends.length - 1,
  };
};

// Every calendar year with its return, the current one included
export const yearsOf = (line: number[], dates: string[]) => {
  const starts = dates.flatMap((date, i) =>
    i > 0 && date.slice(0, 4) !== dates[i - 1].slice(0, 4) ? [i - 1] : [],
  );
  return starts.map((from, i) => ({
    year: dates[from + 1].slice(0, 4),
    value: returnOf(line, from, starts[i + 1] ?? line.length - 1),
  }));
};

export type Order = 'byReturn' | 'byFall';
export const rank = <T extends { line: number[] }>(
  rows: T[],
  from: number,
  order: Order,
) =>
  rows
    .map((row) => ({
      ...row,
      total: returnOf(row.line, from),
      fall: deepestFall(row.line, from),
    }))
    .sort((a, b) =>
      order === 'byReturn' ? b.total - a.total : b.fall - a.fall,
    );
