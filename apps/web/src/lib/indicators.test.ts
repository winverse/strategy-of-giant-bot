/// <reference types="bun" />
import { expect, it } from 'bun:test';
import {
  average,
  bollinger,
  convergence,
  exponential,
  joinCandles,
  strength,
} from '@/lib/indicators';

it('이동평균은 날이 다 찬 뒤부터 있다', () => {
  expect(average([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]);
});

it('지수 이동평균은 첫 평균에서 시작한다', () => {
  expect(exponential([null, 1, 3, 5], 2)).toEqual([null, null, 2, 4]);
});

it('RSI는 오르기만 하면 100, 반반이면 50이다', () => {
  const up = Array.from({ length: 16 }, (_, i) => i + 1);
  const even = Array.from({ length: 15 }, (_, i) => 10 + (i % 2));

  expect(strength(up)[13]).toBeNull();
  expect(strength(up)[15]).toBe(100);
  expect(strength(even)[14]).toBeCloseTo(50);
});

it('볼린저 밴드는 평균에서 표준편차 2배만큼 떨어진다', () => {
  const { upper, lower } = bollinger([1, 3], 2);
  expect([upper[1], lower[1]]).toEqual([4, 0]);
});

it('값이 그대로면 MACD는 0이다', () => {
  const { bars } = convergence(Array(40).fill(7));
  expect([bars[32], bars[33]]).toEqual([null, 0]);
});

it('일봉을 월요일에 시작하는 주로 묶고, 덜 찬 첫 주는 뺀다', () => {
  // 금, 월, 화
  const days = ['2026-01-02', '2026-01-05', '2026-01-06'];
  const candles = days.map((time, i) => ({
    time,
    open: i,
    high: 10 + i,
    low: -i,
    close: 5 + i,
    volume: 1,
  }));
  const weeks = joinCandles(candles, 'week');

  expect(weeks.map(({ time }) => time)).toEqual(['2026-01-06']);
  expect(weeks[0]).toMatchObject({ open: 1, high: 11 + 1, low: -2, close: 7 });
  expect(weeks[0].volume).toBe(2);
  expect(joinCandles(candles, 'month')).toHaveLength(0);
});
