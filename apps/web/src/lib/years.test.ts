/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { PortfolioPoint } from '@/lib/api';
import { shareBeforePublished, yearResults } from '@/lib/years';

const points = (...rows: [string, number][]): PortfolioPoint[] =>
  rows.map(([date, value]) => ({ date, value }));

describe('yearResults', () => {
  const years = yearResults(
    points(
      ['2021-12-28', 90],
      ['2021-12-31', 100],
      ['2022-01-31', 110],
      ['2022-02-15', 88],
      ['2022-02-28', 99],
      ['2022-12-31', 120],
      ['2023-01-03', 114],
    ),
  );

  it('앞 해 마지막 종가부터 재고, 창이 시작한 해는 뺀다', () => {
    expect(years.map((each) => [each.year, each.return])).toEqual([
      [2022, 20],
      [2023, -5],
    ]);
  });

  it('그해 안의 고점에서 가장 깊이 떨어진 폭과 그 자리를 찾는다', () => {
    expect(years.map(({ drawdown }) => drawdown)).toEqual([-20, -5]);
    expect(years[0].peak.value).toBeCloseTo(10);
    expect(years[0].low.value).toBeCloseTo(-12);
    expect(years[1].peak).toEqual({ at: 0, value: 0 });
  });

  it('선은 0에서 시작해 날짜 자리에 놓인다', () => {
    const [first, january] = years[0].points;
    expect(first).toEqual({ at: 0, value: 0 });
    expect(january.at).toBeCloseTo(31 / 365);
    expect(years[0].points.at(-1)?.at).toBe(1);
  });

  it('마지막 해만 끝나지 않은 해다', () => {
    expect(years.map(({ finished }) => finished)).toEqual([true, false]);
  });

  it('가격이 없거나 한 해 안이면 비어 있다', () => {
    expect(yearResults([])).toEqual([]);
    expect(
      yearResults(points(['2022-01-03', 100], ['2022-05-02', 90])),
    ).toEqual([]);
  });
});

describe('shareBeforePublished', () => {
  it('HAA는 2023년 2월까지가 발표 전이다', () => {
    expect(
      [2022, 2023, 2024].map((year) => shareBeforePublished('HAA', year)),
    ).toEqual([1, 2 / 12, 0]);
    expect(shareBeforePublished('DAA', 2022)).toBe(0);
  });
});
