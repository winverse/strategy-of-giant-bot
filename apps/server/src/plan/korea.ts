import { isFixed, watchedOf, weightsOf } from '#plan/catalog';
import type { Holding, Join, KoreaName, PlanName } from '#plan/plan.types';
import type { Market } from '#plan/simulate';
import type { KoreaClose } from '#price/korea.client';

const cash = '0048J0';

// The ETF listed in Korea to buy for each one the strategies below buy: the
// same thing held, then the lowest full cost. None holds commodities as a whole, so DBC's
// share stays in dollar cash
export const koreaOf: Record<string, string> = {
  SPY: '360750', // TIGER 미국S&P500
  VTI: '360750',
  IWM: '280930', // KODEX 미국러셀2000(H)
  VEA: '195970', // PLUS 선진국MSCI(합성 H), MSCI EAFE
  VWO: '195980', // PLUS 신흥국MSCI(합성 H)
  VNQ: '182480', // TIGER 미국MSCI리츠(합성 H)
  IEF: '0085P0', // ACE 미국10년국채액티브
  AGG: '0085P0', // only in the 60/40 benchmark
  TLT: '484790', // KODEX 미국30년국채액티브(H)
  GLD: '0066W0', // SOL 국제금
  BIL: cash, // KODEX 미국머니마켓액티브
  SHY: cash,
  DBC: cash,
};
// What stands in for one before it was listed
const beforeOf: Record<string, string> = {
  '0085P0': '305080', // TIGER 미국채10년선물
  '484790': '304660', // KODEX 미국30년국채울트라선물(H)
  '0066W0': '132030', // KODEX 골드선물(H)
  [cash]: '329750', // TIGER 미국달러단기채권액티브
};
export const koreaCodes = [
  ...new Set([...Object.values(koreaOf), ...Object.values(beforeOf)]),
];

// Those whose every other ETF has a counterpart
export const koreaNames: [KoreaName, PlanName][] = [
  ['K-HAA', 'HAA'],
  ['K-GTAA', 'GTAA'],
  ['K-MA200', 'MA200'],
  ['K-AW', 'AW'],
  ['K-PP', 'PP'],
  ['K-BUF', 'BUF'],
];

export const toKorea = (holdings: Holding[]): Holding[] => {
  const sum = new Map<string, Holding>();
  for (const holding of holdings) {
    const { name, ratio, defenseRatio } = holding;
    const code = koreaOf[name];
    if (!code) throw new Error(`no ETF in Korea for ${name}`);
    const had = sum.get(code);
    sum.set(code, {
      name: code,
      ratio: (had?.ratio ?? 0) + ratio,
      defenseRatio: (had?.defenseRatio ?? 0) + defenseRatio,
      from: [...(had?.from ?? []), holding],
    });
  }
  return [...sum.values()];
};

// One line of value: the older ETF's moves until the day the newer one listed,
// then the newer one's
export const joinAt = (before: KoreaClose[], after: KoreaClose[]) => {
  const [first] = after;
  const last = before.findLast(({ date }) => date <= first.date);
  if (!last) return after;
  return [
    ...before.filter(({ date }) => date < first.date),
    ...after.map(({ date, value }) => ({
      date,
      value: (value * last.value) / first.value,
    })),
  ];
};
const closesOf = (prices: Map<string, KoreaClose[]>, code: string) => {
  const closes = prices.get(code);
  if (!closes?.length) throw new Error(`no prices of ${code}`);
  return closes;
};
export const joinAll = (prices: Map<string, KoreaClose[]>) =>
  new Map(
    [...new Set(Object.values(koreaOf))].map((code) => [
      code,
      code in beforeOf
        ? joinAt(closesOf(prices, beforeOf[code]), closesOf(prices, code))
        : closesOf(prices, code),
    ]),
  );

// The joined ETFs a strategy can buy
export const joinsOf = (
  source: PlanName,
  prices: Map<string, KoreaClose[]>,
): Join[] => {
  const tickers = isFixed(source)
    ? weightsOf[source].map(([ticker]) => ticker)
    : watchedOf(source)
        .filter(({ group }) => group !== 'canary')
        .map(({ name }) => name);
  return [...new Set(tickers.map((ticker) => koreaOf[ticker]))]
    .filter((code) => code in beforeOf)
    .map((code) => ({
      name: code,
      before: beforeOf[code],
      date: closesOf(prices, code)[0].date,
    }));
};

// Prices in Korea on US days. A day is worth the last close in Korea by then; a
// signal read at its US close trades at the next one
export const alignTo = (
  days: string[],
  prices: Map<string, KoreaClose[]>,
): Pick<Market, 'closes' | 'fills'> & { pricesTo: string } => {
  const all = [...prices].map(([code, closes]) => ({ code, closes }));
  // A day some ETFs still miss is left out for all
  const pricesTo = all
    .map(({ closes }) => closes[closes.length - 1].date)
    .sort()[0];
  const late = all.find(({ closes }) => closes[0].date > days[0]);
  if (late) throw new Error(`no price of ${late.code} on ${days[0]}`);

  const valuesBy = new Map(
    all.map(({ code, closes }) => [
      code,
      new Map(closes.map(({ date, value }) => [date, value])),
    ]),
  );
  // The next day every ETF has a close on, so none is bought at a later price
  const shared = all[0].closes
    .map(({ date }) => date)
    .filter(
      (date) =>
        date <= pricesTo &&
        [...valuesBy.values()].every((own) => own.has(date)),
    );
  const tradedOn = days.map((day) => shared.find((date) => date > day));
  const by = tradedOn.map((traded) => {
    const index = traded ? days.findIndex((day) => day >= traded) : -1;
    return index < 0 ? undefined : index;
  });
  const pick = (choose: (code: string, closes: KoreaClose[]) => number[]) =>
    Object.fromEntries(
      all.map(({ code, closes }) => [code, choose(code, closes)]),
    );

  return {
    pricesTo,
    closes: pick((_, closes) => {
      const known = closes.filter(({ date }) => date <= pricesTo);
      return days.map(
        (day) => known.findLast(({ date }) => date <= day)?.value ?? Number.NaN,
      );
    }),
    fills: {
      by,
      prices: pick((code) =>
        tradedOn.map((date) =>
          date ? (valuesBy.get(code)?.get(date) ?? Number.NaN) : Number.NaN,
        ),
      ),
    },
  };
};
