/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import type { Strategy } from '@/lib/api';
import {
  compareOutcomes,
  compareTracks,
  drawdownsFrom,
  measureFrom,
  type Outcome,
  startIndexes,
} from '@/lib/compare';

const series = (strategy: Strategy, values: Record<string, number>) => ({
  strategy,
  points: Object.entries(values).map(([date, value]) => ({ date, value })),
});

const outcome = (strategy: Strategy, values: Partial<Outcome>): Outcome => ({
  strategy,
  return: 0,
  drawdown: 0,
  recovery: 0,
  underwater: null,
  ongoing: false,
  ...values,
});

describe('compareTracks', () => {
  it('세 전략에 모두 있는 날짜만 남긴다', () => {
    const { dates, tracks } = compareTracks([
      series('VAA', {
        '2024-01-02': 100,
        '2024-01-03': 101,
        '2024-01-04': 102,
      }),
      series('DAA', { '2024-01-02': 200, '2024-01-04': 204 }),
    ]);

    expect(dates).toEqual(['2024-01-02', '2024-01-04']);
    expect(tracks.map(({ values }) => values)).toEqual([
      [100, 102],
      [200, 204],
    ]);
  });
});

describe('startIndexes', () => {
  it('달마다 첫 거래일을 고르고 마지막 1년은 뺀다', () => {
    const dates = [
      '2023-12-28',
      '2024-01-02',
      '2024-01-03',
      '2024-02-01',
      '2024-03-01',
      '2025-02-01',
    ];

    expect(startIndexes(dates)).toEqual([0, 1, 3]);
  });

  it('가격이 1년보다 짧거나 없으면 비어 있다', () => {
    expect(startIndexes(['2024-01-02', '2024-06-03'])).toEqual([]);
    expect(startIndexes([])).toEqual([]);
  });
});

describe('measureFrom', () => {
  const comparison = compareTracks([
    series('VAA', {
      '2024-01-01': 100,
      '2024-01-02': 80,
      '2024-01-11': 90,
      '2024-01-12': 100,
      '2024-01-13': 110,
      '2024-01-14': 99,
    }),
  ]);

  it('수익, 최대 낙폭, 고점 아래 가장 오래 머문 날수를 잰다', () => {
    const [result] = measureFrom(comparison, 0);

    expect(result.return).toBeCloseTo(-1);
    expect(result.drawdown).toBeCloseTo(-20);
    expect(result.recovery).toBe(10);
    expect(result.underwater).toEqual({ from: 0, to: 2 });
    expect(result.ongoing).toBe(false);
  });

  it('시작한 날 앞의 고점은 세지 않고, 아직 회복하지 못했으면 알린다', () => {
    const [result] = measureFrom(comparison, 2);

    expect(result.return).toBeCloseTo(10);
    expect(result.drawdown).toBeCloseTo(-10);
    expect(result.recovery).toBe(1);
    expect(result.ongoing).toBe(true);
  });

  it('한 번도 떨어지지 않았으면 낙폭과 회복 기간이 0이다', () => {
    const rising = compareTracks([
      series('HAA', { '2024-01-01': 100, '2024-01-02': 101 }),
    ]);

    expect(measureFrom(rising, 0)[0]).toMatchObject({
      drawdown: 0,
      recovery: 0,
      underwater: null,
      ongoing: false,
    });
  });

  it('그래프의 가장 낮은 점이 최대 낙폭과 같다', () => {
    expect(Math.min(...drawdownsFrom(comparison.tracks[0].values, 0))).toBe(
      measureFrom(comparison, 0)[0].drawdown,
    );
  });
});

describe('compareOutcomes', () => {
  it('수익은 큰 쪽, 낙폭은 덜 떨어진 쪽, 회복 기간은 짧은 쪽이 앞선다', () => {
    const outcomes = [
      outcome('VAA', { return: 10, drawdown: -5, recovery: 300 }),
      outcome('DAA', { return: 30, drawdown: -15, recovery: 200 }),
      outcome('HAA', { return: 20, drawdown: -10, recovery: 100 }),
    ];
    const order = (measure: 'return' | 'drawdown' | 'recovery') =>
      compareOutcomes(outcomes, measure).ranked.map(({ strategy }) => strategy);

    expect(order('return')).toEqual(['DAA', 'HAA', 'VAA']);
    expect(order('drawdown')).toEqual(['VAA', 'HAA', 'DAA']);
    expect(order('recovery')).toEqual(['HAA', 'DAA', 'VAA']);
  });

  it('값이 같으면 함께 1위다', () => {
    const { leaders, close } = compareOutcomes(
      [
        outcome('VAA', { recovery: 305 }),
        outcome('DAA', { recovery: 209 }),
        outcome('HAA', { recovery: 209 }),
      ],
      'recovery',
    );

    expect(leaders).toEqual(['DAA', 'HAA']);
    expect(close).toBe(false);
  });

  it('화면에 같은 숫자로 보이면 함께 1위, 다르게 보이면 따로다', () => {
    const leaders = (a: number, b: number) =>
      compareOutcomes(
        [outcome('VAA', { return: a }), outcome('DAA', { return: b })],
        'return',
      ).leaders;

    expect(leaders(10.004, 9.998)).toEqual(['VAA', 'DAA']);
    expect(leaders(10.006, 10.004)).toEqual(['VAA']);
  });

  it('1위와 2위 차이가 작으면 알린다', () => {
    const near = [
      outcome('VAA', { return: 10 }),
      outcome('DAA', { return: 9 }),
    ];
    const far = [outcome('VAA', { return: 10 }), outcome('DAA', { return: 8 })];

    expect(compareOutcomes(near, 'return').close).toBe(true);
    expect(compareOutcomes(far, 'return').close).toBe(false);
  });
});
