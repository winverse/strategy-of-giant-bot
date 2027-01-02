import { describe, expect, it } from 'bun:test';
import type { RawHistoricalPrice } from '#price/price.types';
import { benchmarkTargets, toBenchmark } from '#strategy/history/benchmark';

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

describe('benchmarkTargets', () => {
  it('첫 월말에 사고 해마다 12월 마지막 거래일에만 비중을 되돌린다', () => {
    const dates = [
      '2024-10-30',
      '2024-10-31',
      '2024-11-29',
      '2024-12-30',
      '2024-12-31',
      '2025-06-30',
      '2025-12-30',
      '2025-12-31',
      '2026-01-02',
    ];

    expect(
      benchmarkTargets(dates, new Date(2026, 0, 5)).map(({ date }) => date),
    ).toEqual(['2024-10-31', '2024-12-31', '2025-12-31']);
  });

  it('끝나지 않은 12월은 월말로 보지 않는다', () => {
    expect(
      benchmarkTargets(
        ['2026-11-30', '2026-12-28'],
        new Date(2026, 11, 29),
      ).map(({ date }) => date),
    ).toEqual(['2026-11-30']);
  });
});

describe('toBenchmark', () => {
  // 11-28에 SPY 60, AGG 40을 100원씩 산다(0.6주, 0.4주)
  // 12-31: 0.6×150 + 0.4×100 = 130, 여기서 78:52로 되돌린다(SPY 0.52주, AGG 0.52주)
  // 01-30: 0.52×150 + 0.52×120 = 140.4. 1월에는 되돌리지 않는다
  // 02-10: 0.52×100 + 0.52×120 = 114.4
  const table: Record<string, RawHistoricalPrice[]> = {
    SPY: rows({
      '2025-11-28': 100,
      '2025-12-31': 150,
      '2026-01-30': 150,
      '2026-02-10': 100,
    }),
    AGG: rows({
      '2025-11-28': 100,
      '2025-12-31': 100,
      '2026-01-30': 120,
      '2026-02-10': 120,
    }),
  };

  it('SPY 60%, AGG 40%를 사서 12월 말에만 비중을 되돌린 값을 준다', () => {
    expect(
      toBenchmark((ticker) => table[ticker], new Date(2026, 1, 11)),
    ).toEqual({
      name: '60/40',
      asOf: '2026-02-10',
      series: [
        { date: '2025-11-28', value: 100 },
        { date: '2025-12-31', value: 130 },
        { date: '2026-01-30', value: 140.4 },
        { date: '2026-02-10', value: 114.4 },
      ],
    });
  });

  it('한 종목의 가격이 늦게 시작하면 둘 다 있는 첫 월말에 산다', () => {
    const late: Record<string, RawHistoricalPrice[]> = {
      ...table,
      SPY: [...table.SPY, ...rows({ '2025-10-31': 90 })],
    };

    expect(
      toBenchmark((ticker) => late[ticker], new Date(2026, 1, 11)).series[0],
    ).toEqual({ date: '2025-11-28', value: 100 });
  });
});
