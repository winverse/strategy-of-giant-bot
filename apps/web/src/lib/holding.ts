import type { Portfolio, PortfolioPoint } from '@/lib/api';
import type { Period } from '@/lib/period';

// Bought at the close of day `from` (-1: before the first day) and held to the
// close of day `to`
export type HeldSpan = Period & { ratio: number };

// When a strategy held a ticker. Each month-end's purchase lasts to the next
// one, the last to the newest close; months in a row at one share are one span.
export const heldSpans = (
  ticker: string,
  rebalances: Portfolio['rebalances'],
  points: PortfolioPoint[],
): HeldSpan[] => {
  const last = points.length - 1;
  const dayOf = (date?: string) =>
    date ? points.findLastIndex((point) => point.date <= date) : last;
  const spans: HeldSpan[] = [];

  rebalances.forEach(({ date, holdings }, i) => {
    // A strategy may list a ticker twice: as offense and as defense
    const ratio = holdings
      .filter(({ name }) => name === ticker)
      .reduce((sum, holding) => sum + holding.ratio, 0);
    if (ratio === 0) return;
    const from = dayOf(date);
    const to = dayOf(rebalances[i + 1]?.date);
    if (to <= from) return;
    const before = spans.at(-1);
    if (before?.to === from && before.ratio === ratio) before.to = to;
    else spans.push({ from, to, ratio });
  });

  return spans;
};

// Percent held through a day. A purchase counts from the day after its close.
export const ratioOn = (spans: HeldSpan[], day: number) =>
  spans.find(({ from, to }) => from < day && day <= to)?.ratio ?? 0;

// Where to write dates under a chart: year starts over a year and a half or
// more, days within ten days, else month starts; at most six of them
export const dateTicks = (points: PortfolioPoint[], { from, to }: Period) => {
  const days =
    (Date.parse(points[to].date) - Date.parse(points[from].date)) / 86_400_000;
  const long = days > 550;
  const short = days <= 10;
  const size = long ? 4 : short ? 10 : 7;
  const starts: number[] = [];
  for (let i = from + 1; i <= to; i++) {
    if (points[i].date.slice(0, size) !== points[i - 1].date.slice(0, size))
      starts.push(i);
  }
  const every = Math.ceil(starts.length / 6);

  return starts
    .filter((_, n) => n % every === 0)
    .map((i) => ({
      at: (i - from) / (to - from),
      label: long
        ? points[i].date.slice(0, 4)
        : short
          ? points[i].date.slice(5).replace('-', '.')
          : `${Number(points[i].date.slice(5, 7))}월`,
    }))
    .filter(({ at }) => at > 0.05 && at < 0.93);
};
