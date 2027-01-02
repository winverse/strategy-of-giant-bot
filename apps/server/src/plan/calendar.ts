import type { Every } from '#plan/plan.types';

// Dates are 'yyyy-MM-dd' strings, always read as UTC days
const DAY = 86_400_000;
export const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const toDate = (time: number) =>
  new Date(time).toISOString().slice(0, 10);
export const addDay = (date: string, days: number) =>
  toDate(toTime(date) + days * DAY);
export const weekdayOf = (date: string) => new Date(toTime(date)).getUTCDay();
const lastDayOf = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

// The nth weekday of a month (1 = Monday); n = -1 is the last one
const nthWeekday = (
  year: number,
  month: number,
  weekday: number,
  n: number,
) => {
  if (n < 0) {
    const last = Date.UTC(year, month, 0);
    return toDate(
      last - ((new Date(last).getUTCDay() - weekday + 7) % 7) * DAY,
    );
  }
  const first = Date.UTC(year, month - 1, 1);
  const shift = (weekday - new Date(first).getUTCDay() + 7) % 7;
  return toDate(first + (shift + (n - 1) * 7) * DAY);
};

// Gregorian Easter (Meeus), two days back
const goodFriday = (year: number) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const l = (32 + 2 * (b % 4) + 2 * i - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return toDate(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1) - 2 * DAY);
};

// A fixed holiday on a Saturday closes the Friday before, on a Sunday the
// Monday after
const observed = (date: string) => {
  const day = weekdayOf(date);
  return day === 6 ? addDay(date, -1) : day === 0 ? addDay(date, 1) : date;
};

const holidays = new Map<number, Set<string>>();
// New York Stock Exchange full-day closings that follow a rule. One-off ones
// (a day of mourning) are not known ahead
export const holidaysOf = (year: number) => {
  const known = holidays.get(year);
  if (known) return known;

  const newYear = `${year}-01-01`;
  const days = new Set([
    // On a Saturday, New Year's Day closes no day at all
    ...(weekdayOf(newYear) === 6 ? [] : [observed(newYear)]),
    nthWeekday(year, 1, 1, 3),
    nthWeekday(year, 2, 1, 3),
    goodFriday(year),
    nthWeekday(year, 5, 1, -1),
    ...(year >= 2022 ? [observed(`${year}-06-19`)] : []),
    observed(`${year}-07-04`),
    nthWeekday(year, 9, 1, 1),
    nthWeekday(year, 11, 4, 4),
    observed(`${year}-12-25`),
  ]);
  holidays.set(year, days);

  return days;
};

export const isTradingDay = (date: string) =>
  ![0, 6].includes(weekdayOf(date)) &&
  !holidaysOf(Number(date.slice(0, 4))).has(date);

const step = (date: string, by: 1 | -1) => {
  let day = date;
  do day = addDay(day, by);
  while (!isTradingDay(day));
  return day;
};
export const nextTradingDay = (date: string) => step(date, 1);
const onOrBeforeTradingDay = (date: string) =>
  isTradingDay(date) ? date : step(date, -1);

const newYork = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  dateStyle: 'short',
});
// The latest day whose close should be out: two hours after 4 pm in New York
export const latestClose = (now: Date) =>
  onOrBeforeTradingDay(
    addDay(newYork.format(new Date(now.getTime() + 6 * 3_600_000)), -1),
  );

export const isMonthEnd = (date: string) =>
  nextTradingDay(date).slice(0, 7) !== date.slice(0, 7);

// The same day `months` earlier. A month's last trading day goes with
// month-ends instead, which is the rule the strategies were published with
export const lookBack = (date: string, months: number) => {
  const [year, month, day] = date.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1 - months, 1));
  const size = lastDayOf(first.getUTCFullYear(), first.getUTCMonth() + 1);
  first.setUTCDate(isMonthEnd(date) ? size : Math.min(day, size));
  return first.toISOString().slice(0, 10);
};

// 'm1' to 'm31' (31 is the last day), 'w1' to 'w5' (1 is Monday), 'd' for every
// day, 'y' for the last trading day of each year
export type PlanKey = string;

export const keysOf: Record<Every, PlanKey[]> = {
  month: Array.from({ length: 31 }, (_, i) => `m${i + 1}`),
  week: Array.from({ length: 5 }, (_, i) => `w${i + 1}`),
  day: ['d'],
};

// The days a plan names, from `from` on, before moving any off a closed day
function* namedDays(key: PlanKey, from: string): Generator<string> {
  const n = Number(key.slice(1));
  if (key[0] === 'w') {
    let day = addDay(from, (n - weekdayOf(from) + 7) % 7);
    for (; ; day = addDay(day, 7)) yield day;
  }
  if (key === 'd') for (let day = from; ; day = nextTradingDay(day)) yield day;

  let [year, month] = from.split('-').map(Number);
  for (; ; month += 1) {
    if (month > 12) [year, month] = [year + 1, 1];
    if (key === 'y' && month !== 12) continue;
    const size = lastDayOf(year, month);
    const day = key === 'y' ? size : Math.min(n, size);
    yield toDate(Date.UTC(year, month - 1, day));
  }
}

// Indexes of the days in `dates` a plan trades on. A closed day moves to the
// trading day before it
export const tradingDaysOf = (key: PlanKey, dates: string[]) => {
  const last = dates[dates.length - 1];
  const found = new Set<number>();
  let at = 0;
  for (const named of namedDays(key, dates[0])) {
    if (onOrBeforeTradingDay(named) > last) break;
    while (at + 1 < dates.length && dates[at + 1] <= named) at += 1;
    if (dates[at] <= named) found.add(at);
  }
  return [...found];
};

export const nextRebalance = (key: PlanKey, last: string) => {
  for (const named of namedDays(key, last)) {
    const day = onOrBeforeTradingDay(named);
    if (day > last) return day;
  }
  throw new Error(`no day after ${last} for ${key}`);
};
