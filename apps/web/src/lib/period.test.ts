/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { PortfolioPoint } from '@/lib/api';
import {
  daysBack,
  monthsBack,
  onDays,
  publishedAt,
  returnOver,
  thin,
  yearReturns,
  yearToDate,
} from '@/lib/period';

const points = (...rows: [string, number][]): PortfolioPoint[] =>
  rows.map(([date, value]) => ({ date, value }));

describe('monthsBack', () => {
  it('같은 날이 휴장이면 그 전 거래일부터 잰다', () => {
    const days = points(
      ['2026-11-26', 100],
      ['2026-11-30', 101],
      ['2026-12-28', 110],
    );
    expect(monthsBack(days, 1)).toEqual({ from: 0, to: 2 });
  });

  it('그달에 없는 날이면 그달 마지막 날로 본다', () => {
    const days = points(
      ['2026-02-27', 100],
      ['2026-03-02', 101],
      ['2026-03-31', 110],
    );
    expect(monthsBack(days, 1)).toEqual({ from: 0, to: 2 });
  });

  it('해를 넘겨 거슬러 가고, 가격이 닿지 않으면 undefined다', () => {
    const days = points(['2025-11-14', 100], ['2026-01-15', 90]);
    expect(monthsBack(days, 2)).toEqual({ from: 0, to: 1 });
    expect(monthsBack(days, 3)).toBeUndefined();
    expect(monthsBack([], 1)).toBeUndefined();
  });
});

describe('daysBack', () => {
  it('거래일 수만큼 앞의 종가부터 재고, 모자라면 undefined다', () => {
    const days = points(
      ['2026-12-23', 100],
      ['2026-12-24', 101],
      ['2026-12-28', 102],
    );
    expect(daysBack(days, 2)).toEqual({ from: 0, to: 2 });
    expect(daysBack(days, 3)).toBeUndefined();
  });
});

describe('yearToDate', () => {
  it('앞 해 마지막 종가부터 재고, 앞 해 가격이 없으면 undefined다', () => {
    const days = points(
      ['2025-12-30', 99],
      ['2025-12-31', 100],
      ['2026-01-02', 101],
      ['2026-12-28', 110],
    );
    expect(yearToDate(days)).toEqual({ from: 1, to: 3 });
    expect(yearToDate(days.slice(2))).toBeUndefined();
    expect(yearToDate([])).toBeUndefined();
  });
});

describe('yearReturns', () => {
  const days = points(
    ['2021-12-28', 90],
    ['2021-12-31', 100],
    ['2022-06-30', 88],
    ['2022-12-30', 120],
    ['2023-01-03', 114],
  );

  it('앞 해 마지막 종가부터 재고, 시작한 해는 빼고, 마지막 해는 끝나지 않았다', () => {
    expect(yearReturns('HAA', days)).toEqual([
      {
        year: 2022,
        period: { from: 1, to: 3 },
        return: 20,
        finished: true,
        early: true,
      },
      {
        year: 2023,
        period: { from: 3, to: 4 },
        return: -5,
        finished: false,
        early: true,
      },
    ]);
    expect(yearReturns('DAA', days).some(({ early }) => early)).toBe(false);
  });

  it('한 해 안이거나 비었으면 없다', () => {
    expect(yearReturns('DAA', days.slice(2, 4))).toEqual([]);
    expect(yearReturns('DAA', [])).toEqual([]);
  });
});

describe('publishedAt', () => {
  it('HAA는 2023년 3월 첫 거래일부터, 나머지는 처음부터다', () => {
    const days = points(['2023-02-28', 1], ['2023-03-01', 1]);
    expect(publishedAt('HAA', days)).toBe(1);
    expect(publishedAt('VAA', days)).toBe(0);
    expect(publishedAt('HAA', days.slice(0, 1))).toBe(1);
  });
});

describe('thin', () => {
  it('점을 줄여도 최고, 최저, 양 끝은 남긴다', () => {
    const days = Array.from({ length: 100 }, (_, i) => ({
      date: String(i),
      value: i === 37 ? 500 : i === 61 ? 1 : 100 + i,
    }));
    const { high, low, kept } = thin(days, { from: 10, to: 99 }, 9);
    expect([high, low]).toEqual([37, 61]);
    expect(kept).toEqual(
      expect.arrayContaining([10, 37, 61, 99]) as unknown as number[],
    );
    expect(kept.length).toBeLessThan(14);
  });
});

describe('returnOver', () => {
  it('화면에 적는 자리까지만 센다', () => {
    expect(returnOver(points(['a', 3], ['b', 4]), 0, 1)).toBe(33.33);
  });
});

describe('onDays', () => {
  it('같은 날의 값만 순서대로 주고, 하루라도 없으면 비교하지 않는다', () => {
    const own = ['2026-01-02', '2026-01-05', '2026-01-06'].map((date, i) => ({
      date,
      value: i,
    }));

    expect(onDays(own, own.slice(1))).toEqual(own.slice(1));
    expect(onDays(own.slice(1), own)).toBeUndefined();
  });
});
