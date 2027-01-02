import { lookBack } from '#plan/calendar';
import type { Observation, RawHistoricalPrice } from '#price/price.types';

const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;

// Index of the last row on or before a date
const lastOn = (rows: { date: string }[], date: string) => {
  let low = 0;
  let high = rows.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (rows[middle].date <= date) low = middle;
    else high = middle - 1;
  }
  return rows[low]?.date <= date ? low : -1;
};

// Reports the 2025 and 2026 government shutdowns held back
// (https://www.bls.gov/bls/2025-lapse-revised-release-dates.htm)
const publishedLate: Record<string, string> = {
  '2025-09-01': '2025-11-20',
  '2025-11-01': '2025-12-16',
  '2026-01-01': '2026-02-11',
};

// A month's unemployment is published early the next month; counting it from
// the 10th keeps a signal from reading a figure nobody had yet
const publishedOn = ({ date }: Observation) => {
  if (publishedLate[date]) return publishedLate[date];
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month, 10)).toISOString().slice(0, 10);
};

// Everything the rules read, for any trading day
export class Readings {
  private readonly rows = new Map<string, RawHistoricalPrice[]>();
  private readonly jobs: (Observation & { published: string })[];
  readonly calendar: string[];

  constructor(
    prices: Map<string, RawHistoricalPrice[]>,
    unemployment: Observation[],
  ) {
    for (const [ticker, raw] of prices) {
      this.rows.set(
        ticker,
        [...raw].sort((a, b) => a.date.localeCompare(b.date)),
      );
    }
    this.jobs = unemployment.map((row) => ({
      ...row,
      published: publishedOn(row),
    }));
    this.calendar = [
      ...new Set([...this.rows.values()].flat().map(({ date }) => date)),
    ].sort();
  }

  rowsOf(ticker: string) {
    const rows = this.rows.get(ticker);
    if (!rows?.length) throw new Error(`no prices for ${ticker}`);
    return rows;
  }

  row(ticker: string, date: string) {
    const rows = this.rowsOf(ticker);
    const at = lastOn(rows, date);
    if (at < 0) throw new Error(`no ${ticker} price on or before ${date}`);
    return rows[at];
  }

  // Dividend-adjusted close, `months` before the date
  close(ticker: string, date: string, months = 0) {
    return this.row(ticker, months ? lookBack(date, months) : date)
      .adjustedClose;
  }

  // Percent over the last `months`
  change(ticker: string, date: string, months: number) {
    return (
      (this.close(ticker, date) / this.close(ticker, date, months) - 1) * 100
    );
  }

  // Percent above the average of this month's close and the 12 before it
  overYear(ticker: string, date: string) {
    const closes = Array.from({ length: 13 }, (_, months) =>
      this.close(ticker, date, months),
    );
    return (closes[0] / mean(closes) - 1) * 100;
  }

  // Yearly size, in percent, of a fixed mix's losing days over the last `count`
  downside(budgets: Record<string, number>, date: string, count: number) {
    const end = this.calendar.findLastIndex((day) => day <= date) + 1;
    const days = this.calendar.slice(end - count - 1, end);
    if (days.length <= count)
      throw new Error(`no ${count} days of returns on ${date}`);
    const total = Object.values(budgets).reduce((a, b) => a + b, 0);
    const lines = Object.entries(budgets).map(([ticker, budget]) => ({
      part: budget / total,
      closes: days.map((day) => this.close(ticker, day)),
    }));
    const squares = days.slice(1).map((_, i) => {
      const change = lines.reduce(
        (sum, { part, closes }) => sum + part * (closes[i + 1] / closes[i] - 1),
        0,
      );
      return Math.min(0, change) ** 2;
    });
    return Math.sqrt(252 * mean(squares)) * 100;
  }

  // Close as traded and its 200-day average
  average200(ticker: string, date: string): [number, number] {
    const rows = this.rowsOf(ticker);
    const at = lastOn(rows, date);
    if (at < 199) throw new Error(`no 200-day average of ${ticker} on ${date}`);
    return [
      rows[at].close,
      mean(rows.slice(at - 199, at + 1).map(({ close }) => close)),
    ];
  }

  over200(ticker: string, date: string) {
    const [close, average] = this.average200(ticker, date);
    return (close / average - 1) * 100;
  }

  // Months known on a date, each with the average of it and the 11 before
  unemployment(date: string): [string, number, number][] {
    const known = this.jobs.filter(({ published }) => published <= date);
    return known
      .map(({ date: month, value }, i): [string, number, number] => [
        month,
        value,
        mean(known.slice(Math.max(0, i - 11), i + 1).map((row) => row.value)),
      ])
      .slice(11);
  }

  // Points above its own 12-month average
  overJobs(date: string) {
    const latest = this.unemployment(date).at(-1);
    if (!latest) throw new Error(`no unemployment average on ${date}`);
    return latest[1] - latest[2];
  }
}
