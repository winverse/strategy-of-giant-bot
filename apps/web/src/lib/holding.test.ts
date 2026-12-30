/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { dateTicks, heldSpans, ratioOn } from '@/lib/holding';

const points = [
  '2026-09-30',
  '2026-10-15',
  '2026-10-30',
  '2026-11-16',
  '2026-11-30',
  '2026-12-28',
].map((date) => ({ date, value: 1 }));

const bought = (date: string, ...holdings: [string, number][]) => ({
  date,
  mode: 'offense' as const,
  holdings: holdings.map(([name, ratio]) => ({ name, ratio })),
  changed: true,
});

describe('heldSpans', () => {
  it('산 월말부터 다음 월말까지, 마지막은 최근 종가까지 들고 있다', () => {
    expect(
      heldSpans(
        'SPY',
        [
          bought('2026-09-30', ['SPY', 25]),
          bought('2026-10-30', ['BIL', 100]),
          bought('2026-11-30', ['SPY', 20]),
        ],
        points,
      ),
    ).toEqual([
      { from: 0, to: 2, ratio: 25 },
      { from: 4, to: 5, ratio: 20 },
    ]);
  });

  it('같은 비중으로 이어지면 한 구간, 비중이 바뀌면 나눈다. 두 번 적힌 종목은 더한다', () => {
    expect(
      heldSpans(
        'IEF',
        [
          bought('2026-09-30', ['IEF', 25]),
          bought('2026-10-30', ['IEF', 25]),
          bought('2026-11-30', ['IEF', 25], ['IEF', 50]),
        ],
        points,
      ),
    ).toEqual([
      { from: 0, to: 4, ratio: 25 },
      { from: 4, to: 5, ratio: 75 },
    ]);
  });

  it('첫날보다 먼저 산 것은 첫날에도 들고 있다', () => {
    const spans = heldSpans(
      'SPY',
      [bought('2026-08-31', ['SPY', 25]), bought('2026-10-30', ['BIL', 100])],
      points,
    );

    expect(spans).toEqual([{ from: -1, to: 2, ratio: 25 }]);
    expect(ratioOn(spans, 0)).toBe(25);
  });

  it('산 적이 없으면 비어 있다', () => {
    expect(
      heldSpans('TLT', [bought('2026-09-30', ['SPY', 25])], points),
    ).toEqual([]);
  });
});

describe('ratioOn', () => {
  it('산 날은 종가에 샀으니 다음 날부터 센다', () => {
    const spans = [{ from: 2, to: 4, ratio: 20 }];

    expect([1, 2, 3, 4, 5].map((day) => ratioOn(spans, day))).toEqual([
      0, 0, 20, 20, 0,
    ]);
  });
});

describe('dateTicks', () => {
  it('짧은 기간은 달, 긴 기간은 해를 적는다', () => {
    expect(
      dateTicks(points, { from: 0, to: 5 }).map(({ label }) => label),
    ).toEqual(['10월', '11월']);

    const years = Array.from({ length: 48 }, (_, i) => ({
      date: `${2023 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-15`,
      value: 1,
    }));
    expect(
      dateTicks(years, { from: 0, to: 47 }).map(({ label }) => label),
    ).toEqual(['2024', '2025', '2026']);
  });

  it('며칠짜리 기간은 날짜를 적는다', () => {
    const days = ['18', '21', '22', '23', '24', '28'].map((day) => ({
      date: `2026-12-${day}`,
      value: 1,
    }));
    expect(
      dateTicks(days, { from: 0, to: 5 }).map(({ label }) => label),
    ).toEqual(['12.21', '12.22', '12.23', '12.24']);
  });
});
