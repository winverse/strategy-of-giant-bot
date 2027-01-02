/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import {
  factsOf,
  fallsFrom,
  percentsFrom,
  rank,
  returnOf,
  startOf,
  yearlyOf,
  yearsOf,
} from '@/lib/series';

describe('startOf', () => {
  const dates = ['2025-12-31', '2026-01-30', '2026-02-27', '2026-03-31'];

  it('그 달에 같은 날이 없으면 말일로, 휴장이면 그 전 거래일로 간다', () => {
    expect(startOf(dates, 'p1m')).toBe(2);
    expect(startOf(['2026-01-02', '2026-01-09', '2026-02-11'], 'p1m')).toBe(1);
  });
  it('올해는 지난해 마지막 종가부터 잰다', () => {
    expect(startOf(dates, 'ytd')).toBe(0);
  });
  it('이력이 모자라거나 최대면 처음부터 잰다', () => {
    expect(startOf(dates, 'p5y')).toBe(0);
    expect(startOf(dates, 'max')).toBe(0);
  });
});

describe('수익률과 낙폭', () => {
  it('구간의 첫날을 0%로 둔다', () => {
    expect(returnOf([50, 100, 120], 1)).toBeCloseTo(20);
    expect(percentsFrom([50, 100, 120], 1)[0]).toBe(0);
  });
  it('낙폭은 구간 안의 고점에서 잰다', () => {
    const falls = fallsFrom([200, 100, 80, 120, 90], 1);
    [0, -20, 0, -25].forEach((value, i) => {
      expect(falls[i]).toBeCloseTo(value);
    });
  });
  it('2년에 1.21배면 연 10%다', () => {
    expect(yearlyOf(1.21, ['2024-01-01', '2025-12-31'])).toBeCloseTo(10, 1);
  });
});

it('기간 성과는 오른 달과 전체 달을 센다', () => {
  const dates = ['2026-01-30', '2026-02-27', '2026-03-31', '2026-04-30'];
  const facts = factsOf([100, 110, 99, 120], dates, 0);

  expect([facts.up, facts.months]).toEqual([2, 3]);
  expect(facts.fall).toBeCloseTo(-10);
});

it('하루치 변화로는 변동성을 내지 않는다', () => {
  expect(factsOf([100, 101], ['2025-12-31', '2026-01-02'], 0).volatility).toBe(
    null,
  );
});

it('연도별 수익률은 지난해 마지막 종가부터 재고 첫 해는 뺀다', () => {
  const dates = ['2024-12-30', '2024-12-31', '2025-12-31', '2026-03-02'];
  const years = yearsOf([90, 100, 110, 121], dates);

  expect(years.map(({ year }) => year)).toEqual(['2025', '2026']);
  expect(years[1].value).toBeCloseTo(10);
});

it('순위는 수익률이 높은 순서나 낙폭이 작은 순서다', () => {
  const rows = [
    { name: 'a', line: [100, 50, 200] },
    { name: 'b', line: [100, 90, 110] },
  ];
  const names = (order: 'byReturn' | 'byFall') =>
    rank(rows, 0, order).map(({ name }) => name);

  expect(names('byReturn')).toEqual(['a', 'b']);
  expect(names('byFall')).toEqual(['b', 'a']);
});
