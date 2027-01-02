import { describe, expect, it } from 'bun:test';
import {
  momentumWeights,
  scoreTicker,
  scoreTrend,
} from '#strategy/momentum/score';
import { priceOn, rawPrices, today } from '#test/fixtures/prices';

describe('scoreTicker', () => {
  const { outline, momentumScore } = scoreTicker('SPY', rawPrices, today);

  it('기준 월말을 1·3·6·12개월 전 월말과 비교한다', () => {
    expect(outline.map(({ from, to }) => [from, to])).toEqual([
      ['2026-09-30', '2026-10-30'],
      ['2026-07-31', '2026-10-30'],
      ['2026-04-30', '2026-10-30'],
      ['2025-10-31', '2026-10-30'],
    ]);
  });

  it('배당 조정 종가로 13612W 모멘텀 점수를 계산한다', () => {
    const expected = [
      ['2026-09-30', 12],
      ['2026-07-31', 4],
      ['2026-04-30', 2],
      ['2025-10-31', 1],
    ]
      .map(
        ([date, weight]) =>
          ((priceOn('2026-10-30') / priceOn(date as string)) * 100 - 100) *
          (weight as number),
      )
      .reduce((a, b) => a + b, 0);

    expect(momentumScore).toBeGreaterThan(0);
    // 반올림한 항 4개와 합계 때문에 소수 둘째 자리만 달라질 수 있다
    expect(Math.abs(momentumScore - expected)).toBeLessThanOrEqual(0.025);
  });
});

describe('scoreTicker (13612U, HAA)', () => {
  const { outline, momentumScore } = scoreTicker(
    'TIP',
    rawPrices,
    today,
    momentumWeights.HAA,
  );

  it('1·3·6·12개월 수익률의 단순평균을 모멘텀 점수로 쓴다', () => {
    const returns = [
      '2026-09-30',
      '2026-07-31',
      '2026-04-30',
      '2025-10-31',
    ].map((date) => (priceOn('2026-10-30') / priceOn(date)) * 100 - 100);
    const expected = returns.reduce((a, b) => a + b, 0) / 4;

    expect(outline.map(({ from }) => from)).toEqual([
      '2026-09-30',
      '2026-07-31',
      '2026-04-30',
      '2025-10-31',
    ]);
    expect(momentumScore).toBeGreaterThan(0);
    expect(Math.abs(momentumScore - expected)).toBeLessThanOrEqual(0.025);
  });

  it('VAA와 DAA는 계속 13612W 가중치를 쓴다', () => {
    expect(momentumWeights.VAA).toEqual([12, 4, 2, 1]);
    expect(momentumWeights.DAA).toEqual([12, 4, 2, 1]);
  });
});

describe('scoreTrend (GTAA)', () => {
  const { outline, momentumScore } = scoreTrend('SPY', rawPrices, today);

  it('기준 월말 종가가 그 달을 포함한 10개 월말 평균보다 몇 % 높은지 잰다', () => {
    const monthEnds = [
      '2026-10-30',
      '2026-09-30',
      '2026-08-31',
      '2026-07-31',
      '2026-06-30',
      '2026-05-29',
      '2026-04-30',
      '2026-03-31',
      '2026-02-27',
      '2026-01-30',
    ];
    const average = monthEnds.map(priceOn).reduce((a, b) => a + b, 0) / 10;

    expect(momentumScore).toBeCloseTo(
      (priceOn('2026-10-30') / average) * 100 - 100,
      2,
    );
    expect(momentumScore).toBeGreaterThan(0);
  });

  it('평균보다 조금이라도 높으면 0으로 반올림하지 않고, 같으면 정확히 0이다', () => {
    const flat = rawPrices.map((price) => ({ ...price, adjustedClose: 100.1 }));
    const barelyAbove = flat.map((price) =>
      price.date === '2026-10-30'
        ? { ...price, adjustedClose: 100.104 }
        : price,
    );

    expect(scoreTrend('SPY', flat, today).momentumScore).toBe(0);
    expect(scoreTrend('SPY', barelyAbove, today).momentumScore).toBeGreaterThan(
      0,
    );
  });

  it('가장 오래된 월말부터 기준 월말까지를 한 줄로 알린다', () => {
    expect(outline.map(({ from, to }) => [from, to])).toEqual([
      ['2026-01-30', '2026-10-30'],
    ]);
  });
});
