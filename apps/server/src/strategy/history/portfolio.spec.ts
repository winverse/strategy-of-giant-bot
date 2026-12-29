import { describe, expect, it } from 'bun:test';
import type { RawHistoricalPrice } from '#price/price.types';
import {
  portfolioReturns,
  rebalancesSince,
  simulatePortfolio,
  seriesFrom,
  type Target,
  toTargets,
  yearsStart,
} from '#strategy/history/portfolio';
import type { AllocationMonth } from '#strategy/strategy.types';

const rows = (closes: Record<string, number>): RawHistoricalPrice[] =>
  Object.entries(closes)
    .map(([date, adjustedClose]) => ({
      date,
      open: 0,
      high: 0,
      low: 0,
      close: 0,
      adjustedClose,
      volume: 0,
    }))
    .reverse();

const pricesOf =
  (table: Record<string, RawHistoricalPrice[]>) => (ticker: string) =>
    table[ticker] ?? [];

const calendarOf = (table: Record<string, RawHistoricalPrice[]>) =>
  Object.values(table).flatMap((prices) => prices.map(({ date }) => date));

// 손으로 계산한 두 달:
// 01-30 종가에 A 50%, B 50%로 100을 산다(A 0.5주, B 1주)
// 02-10: 0.5×110 + 1×50 = 105 (A 비중이 55/105로 커짐, 다시 맞추지 않음)
// 02-27: 0.5×120 + 1×40 = 100, 이 종가에 A 100%로 다시 맞춤(A 100/120주)
// 03-10: 100/120×132 = 110, 03-31: 100/120×120 = 100
const table = {
  A: rows({
    '2026-01-29': 99,
    '2026-01-30': 100,
    '2026-02-10': 110,
    '2026-02-27': 120,
    '2026-03-10': 132,
    '2026-03-31': 120,
  }),
  B: rows({
    '2026-01-29': 49,
    '2026-01-30': 50,
    '2026-02-10': 50,
    '2026-02-27': 40,
    '2026-03-10': 40,
    '2026-03-31': 44,
  }),
};

const targets: Target[] = [
  {
    date: '2026-01-30',
    weights: new Map([
      ['A', 0.5],
      ['B', 0.5],
    ]),
  },
  { date: '2026-02-27', weights: new Map([['A', 1]]) },
];

const month = (
  baseDate: string,
  holdings: { name: string; ratio: number }[],
): AllocationMonth => ({
  baseDate,
  mode: 'offense',
  canary: [],
  holdings: holdings.map((holding) => ({ ...holding, defenseRatio: 0 })),
  scores: [],
});

describe('simulatePortfolio', () => {
  it('월말 종가에 비중을 다시 맞추고, 그사이에는 가격 따라 비중이 흘러가게 둔다', () => {
    const points = simulatePortfolio(
      targets,
      pricesOf(table),
      calendarOf(table),
    );

    expect(
      points.map(({ date, value }) => [date, Number(value.toFixed(6))]),
    ).toEqual([
      ['2026-01-30', 100],
      ['2026-02-10', 105],
      ['2026-02-27', 100],
      ['2026-03-10', 110],
      ['2026-03-31', 100],
    ]);
  });

  it('그날 행이 없는 종목은 마지막 종가를 그대로 쓴다', () => {
    // A만 03-10 행이 빠졌다. B는 있어서 달력에는 03-10이 있다
    const missing = {
      ...table,
      A: table.A.filter(({ date }) => date !== '2026-03-10'),
    };
    const points = simulatePortfolio(
      targets,
      pricesOf(missing),
      calendarOf(missing),
    );
    const on = (date: string) =>
      points.find((point) => point.date === date)?.value;

    // A 100/120주 × 02-27 종가 120
    expect(on('2026-03-10')).toBeCloseTo(100, 9);
    expect(on('2026-03-31')).toBeCloseTo(100, 9);
  });

  it('비중 합이 100이 아니어도(DAA 16.67×6) 1로 맞추고, 같은 종목은 더한다', () => {
    const [target] = toTargets([
      month('2026-01-30', [
        ...['A', 'B', 'C', 'D', 'E'].map((name) => ({ name, ratio: 16.67 })),
        { name: 'A', ratio: 16.67 },
      ]),
    ]);
    const total = [...target.weights.values()].reduce((a, b) => a + b, 0);

    expect(total).toBeCloseTo(1, 12);
    expect(target.weights.get('A')).toBeCloseTo(2 / 6, 12);
  });
});

describe('portfolioReturns', () => {
  const points = simulatePortfolio(targets, pricesOf(table), calendarOf(table));

  it('최근 종가에서 7일, 1개월, 1년 전(휴장이면 그 전 거래일) 값과 견준다', () => {
    // 03-31 기준: 7일 전 03-24 → 03-10(110), 1개월 전 02-28(토) → 02-27(100)
    expect(portfolioReturns(points)).toEqual({
      week: { from: '2026-03-10', rateOfReturn: -9.09 },
      month: { from: '2026-02-27', rateOfReturn: 0 },
      // 1년, 3년, 5년 전에는 아직 사지 않았다
      year: null,
      threeYears: null,
      fiveYears: null,
    });
  });

  it('달 중간에 시작하는 기간도 그날 값에서 잰다', () => {
    // 03-10 기준 1개월 전 02-10(105): 110 / 105 - 1
    const untilTenth = points.filter(({ date }) => date <= '2026-03-10');

    expect(portfolioReturns(untilTenth).month).toEqual({
      from: '2026-02-10',
      rateOfReturn: 4.76,
    });
  });

  it('3년, 5년 전(휴장이면 그 전 거래일) 값과 견주고, 기록이 그보다 짧으면 null이다', () => {
    const long = [
      { date: '2021-11-30', value: 100 },
      { date: '2021-12-01', value: 101 },
      { date: '2023-12-01', value: 120 },
      { date: '2026-12-02', value: 150 },
    ];

    // 5년 전 2021-12-02 → 12-01(101): 150 / 101 - 1
    // 3년 전 2023-12-02(토) → 12-01(120): 150 / 120 - 1
    expect(portfolioReturns(long)).toMatchObject({
      threeYears: { from: '2023-12-01', rateOfReturn: 25 },
      fiveYears: { from: '2021-12-01', rateOfReturn: 48.51 },
    });
    // 첫 매수가 5년 창보다 늦으면 짧은 기간으로 바꿔 재지 않는다
    expect(portfolioReturns(long.slice(2)).fiveYears).toBeNull();
  });

  it('기간 시작부터 100으로 다시 매긴 값을 준다', () => {
    expect(seriesFrom(points, '2026-02-10').map(({ value }) => value)).toEqual([
      100, 95.2381, 104.7619, 95.2381,
    ]);
  });
});

describe('yearsStart', () => {
  const at = (...dates: string[]) => dates.map((date) => ({ date, value: 1 }));

  it('올해 앞의 다섯 해가 온전히 들어가도록 그 전해 마지막 종가를 준다', () => {
    const dates = ['2020-12-30', '2020-12-31', '2021-01-04', '2021-12-31'];

    expect(yearsStart(at(...dates, '2026-12-28'))).toBe('2020-12-31');
    // 새해 첫 종가가 나오면 한 해 뒤로 옮긴다
    expect(yearsStart(at(...dates, '2026-12-31'))).toBe('2020-12-31');
    expect(yearsStart(at(...dates, '2027-01-04'))).toBe('2021-12-31');
  });

  it('가격이 거기까지 닿지 않거나 없으면 undefined다', () => {
    expect(yearsStart(at('2022-01-31', '2026-12-28'))).toBeUndefined();
    expect(yearsStart([])).toBeUndefined();
  });
});

describe('rebalancesSince', () => {
  it('기간 시작에 들고 있던 월말과 그 뒤 월말마다 산 종목, 전 달과 달라졌는지를 준다', () => {
    const months = [
      month('2026-01-30', [{ name: 'A', ratio: 100 }]),
      month('2026-02-27', [{ name: 'A', ratio: 100 }]),
      month('2026-03-31', [{ name: 'B', ratio: 100 }]),
    ];

    expect(
      rebalancesSince(months, '2026-02-01').map(({ date, changed }) => [
        date,
        changed,
      ]),
    ).toEqual([
      ['2026-01-30', true],
      ['2026-02-27', false],
      ['2026-03-31', true],
    ]);
    // 기간이 월말에 시작하면 그 월말부터
    expect(
      rebalancesSince(months, '2026-02-27').map(({ date }) => date),
    ).toEqual(['2026-02-27', '2026-03-31']);
  });
});
